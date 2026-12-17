<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use App\Mail\MembresiaFinPruebaMail;
use App\Mail\MembresiaRecordatorioPagoMail;
use App\Models\Membresia;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('obligaciones:renovar')->daily();

Schedule::command('notificaciones:tributarias')->dailyAt('10:00');
Schedule::command('notificaciones:urgente-final')->cron('0 10,15,18 * * *');

// Encola una vez al día (10:00, hora de Ecuador) la revisión de fases de la IA: worker_campanas.py envía los correos automáticos.
// Cada fase solo envía los días que le tocan según su calendario
Schedule::command('campanas:auto')->dailyAt('10:00')->withoutOverlapping();

Artisan::command('membresias:avisar-fin-prueba', function() {
    Membresia::where('origen', 'prueba')->where('activa', true)->whereNull('aviso_fin_at')
        ->eachById(function (Membresia $m){
            if ($m->estado() === 'prueba' && $m->restantes() > 0){
                return;
            }
            try{
                Mail::to($m->correo)->send(new MembresiaFinPruebaMail($m));
                $m->forceFill(['aviso_fin_at' => now()])->save();
                $m->registrar('aviso_fin', 'Se le avisó por correo que terminó su prueba');
                $this->info("Aviso enviado a {$m->correo}");
            }catch (\Throwable $e){
                Log::error('No se pudo avisar el fin de la prueba', ['membresia' => $m->id, 'error'=> $e->getMessage()]);
            }
        });
})->purpose('Avisa por correo a quien terminó su prueba gratis de la membresía');

Schedule::command('membresias:avisar-fin-prueba')->dailyAt('09:00')->withoutOverlapping();

Artisan::command('membresias:recordar-pago', function () {
    Membresia::where('activa', true)
        ->whereNull('solicitud_tipo')
        ->whereBetween('periodo_vence_at', [now(), now()->addDays(Membresia::DIAS_AVISO_PAGO)])
        ->where(fn ($q) => $q->whereNull('aviso_vence_at')->orWhereColumn('aviso_vence_at', '<', 'periodo_inicia_at'))
        ->eachById(function (Membresia $m) {
            try {
                Mail::to($m->correo)->send(new MembresiaRecordatorioPagoMail($m));
                $m->forceFill(['aviso_vence_at' => now()])->save();
                $m->registrar('aviso_pago', 'Se le recordó por correo el pago antes del vencimiento');
                $this->info("Recordatorio enviado a {$m->correo}");
            } catch (\Throwable $e) {
                // Sin marcar: se vuelve a intentar al día siguiente
                Log::error('No se pudo enviar el recordatorio de pago', ['membresia' => $m->id, 'error' => $e->getMessage()]);
            }
        });
})->purpose('Recuerda el pago 5 días antes de que venza la membresía');

Schedule::command('membresias:recordar-pago')->dailyAt('09:00')->withoutOverlapping();
