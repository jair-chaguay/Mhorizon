<?php

namespace App\Http\Controllers\Api;
use App\Models\Usuario;
use Illuminate\Support\Facades\Hash;
use App\Http\Controllers\Controller;
use App\Mail\PagoMembresiaMail;
use App\Models\PagoMembresia;
use App\Services\CorreoMilton;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class PagoMembresiaController extends Controller
{
    private const URL_CONFIRMAR = 'https://paymentbox.payphonetodoesposible.com/api/confirm';
    private const ROL_MIEMBRO = 4;

    public function iniciar(Request $request)
    {
        $data = $request->validate([
            'nombre'   => 'required|string|max:255',
            'empresa'  => 'required|string|max:255',
            'correo'   => 'required|email|max:255',
            'telefono' => 'required|string|max:50',
            'ciudad'   => 'required|string|max:100',
            'perfil'   => 'required|string|max:100',
            'mensaje'  => 'nullable|string|max:2000',
            // Renovación desde el portal de miembros o el chat (solo cambia la referencia que ve el cliente en PayPhone)
            'renovacion' => 'nullable|boolean',
        ]);
        $renovacion = (bool) ($data['renovacion'] ?? false);
        unset($data['renovacion']);

        $base = (int) config('services.payphone.precio_centavos');
        $iva  = (int) round($base * config('services.payphone.iva') / 100);

        $pago = PagoMembresia::create($data + [
            'client_transaction_id' => 'MEM-' . now()->format('ymdHis') . '-' . Str::upper(Str::random(6)),
            'monto_base'            => $base,
            'iva'                   => $iva,
            'monto'                 => $base + $iva,
            'estado'                => 'pendiente',
        ]);

        return response()->json([
            'token'               => config('services.payphone.token'),
            'storeId'             => config('services.payphone.store_id'),
            'clientTransactionId' => $pago->client_transaction_id,
            'amount'              => $pago->monto,
            'amountWithTax'       => $pago->monto_base,
            'tax'                 => $pago->iva,
            'currency'            => 'USD',
            'reference'           => $renovacion ? 'Membresía MHORIZON - renovación' : 'Membresía MHORIZON - primer mes',
            'iva'                 => (int) config('services.payphone.iva'),
        ]);
    }

    public function confirmar(Request $request)
    {
        $data = $request->validate([
            'id' => 'required|integer',
            'clientTransactionId' => 'required|string|max:50',
        ]);

        $pago = PagoMembresia::where('client_transaction_id', $data['clientTransactionId'])->first();
        if (!$pago) {
            return response()->json(['estado'=>'error', 'mensaje'=> 'No encontramos este pago.'], 404);
        }
        
        if($pago->estado !== 'pendiente') {
            return response()->json($this->resultado($pago));
        }

        $respuesta = Http::withToken(config('services.payphone.token'))
            ->acceptJson()
            ->timeout(30)
            ->post(self::URL_CONFIRMAR, [
                'id' => (int) $data['id'],
                'clientTxId' => $pago->client_transaction_id,
            ]);

        if ($respuesta->failed()){
            Log::warning('PayPhone confirm falló', ['pago' => $pago->id, 'body' => $respuesta->body()]);
            $pago->update(['estado' => 'error', 'respuesta_payphone' => $respuesta->json() ?? ['raw' => $respuesta->body()]]);
            return response()->json(['estado' => 'error', 'mensaje' => 'No pudimos verificar el pago con PayPhone.'], 502);
        }

        $r = $respuesta->json();
        $aprobadoEnPayPhone = (int) ($r['statusCode'] ?? 0) === 3;
        $montoCorrecto = (int) ($r['amount'] ?? -1) === (int) $pago->monto
            && ($r['clientTransactionId'] ?? null) === $pago->client_transaction_id;

        $estado = match (true) {
            $aprobadoEnPayPhone && $montoCorrecto => 'aprobado',
            $aprobadoEnPayPhone                   => 'revisar',   // pagó, pero algo no cuadra: lo revisa el equipo
            (int) ($r['statusCode'] ?? 0) === 2   => 'cancelado',
            default                               => 'rechazado',
        };

        $pago->update([
            'estado'                  => $estado,
            'payphone_transaction_id' => $r['transactionId'] ?? $data['id'],
            'codigo_autorizacion'     => $r['authorizationCode'] ?? null,
            'tarjeta'                 => $r['cardBrand'] ?? null,
            'ultimos_digitos'         => $r['lastDigits'] ?? null,
            'respuesta_payphone'      => $r,
            'pagado_at'               => $aprobadoEnPayPhone ? now() : null,
        ]);
        $cuenta = $estado === 'aprobado' ? $this->crearCuentaMiembro($pago) : null;

        if ($aprobadoEnPayPhone) {
            try {
                CorreoMilton::avisarMembresia(new PagoMembresiaMail($pago, false, $cuenta));
                Mail::to($pago->correo)->send(new PagoMembresiaMail($pago, true, $cuenta));
            } catch (\Throwable $e) {
                Log::error('No se pudieron enviar los correos del pago de membresía', ['pago' => $pago->id, 'error' => $e->getMessage()]);
            }
        }

        return response()->json($this->resultado($pago));
    }

    private function resultado(PagoMembresia $pago): array
    {
        return [
            'estado'      => $pago->estado,
            'monto'       => $pago->montoTexto(),
            'autorizacion'=> $pago->codigo_autorizacion,
            'referencia'  => $pago->client_transaction_id,
        ];
    }


        /**
     * Crea el usuario del portal de miembros.
     * Devuelve: 'creada' | 'existente' | 'conflicto' (con ese correo ingresa alguien del equipo o un cliente) | 'error'
     */
    private function crearCuentaMiembro(PagoMembresia $pago): string
    {
        try {
            $correo = mb_strtolower(trim($pago->correo));
            $existente = Usuario::withTrashed()->conCorreoDeAcceso($correo)->first();

            if ($existente) {
                // Nunca se toca una cuenta de personal o de cliente
                if ((int) $existente->rol_id !== self::ROL_MIEMBRO) {
                    return 'conflicto';
                }
                if ($existente->trashed()) {
                    $existente->restore();
                }
                $existente->update(['activo' => true]);
                $pago->update(['usuario_id' => $existente->id]);
                return 'existente';
            }

            $partes = preg_split('/\s+/', trim($pago->nombre), 2);
            $usuario = Usuario::create([
                'rol_id'        => self::ROL_MIEMBRO,
                'cliente_id'    => null,
                'nombre'        => $partes[0],
                'apellido'      => $partes[1] ?? '',
                'correo'        => $correo,
                // Contraseña aleatoria que nadie conoce: el cliente crea la suya con "Recuperar credenciales"
                'password_hash' => Hash::make(Str::random(40)),
                'cargo'         => $pago->perfil,
                'activo'        => true,
            ]);
            $pago->update(['usuario_id' => $usuario->id]);

            return 'creada';
        } catch (\Throwable $e) {
            Log::error('No se pudo crear la cuenta del miembro', ['pago' => $pago->id, 'error' => $e->getMessage()]);
            return 'error';
        }
    }
}