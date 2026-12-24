<?php

namespace App\Services;

// Precio de la membresía según los meses que se contratan. Los montos van en centavos.
// El sitio muestra el mismo cálculo en frontend/src/components/Membresia/plazo.ts: si cambia un descuento, se cambia en los dos.
class PrecioMembresia
{
    public const MESES_MAXIMO = 12;

    // Desde cuántos meses => porcentaje de descuento (el primero que se cumple)
    public const DESCUENTOS = [12 => 10, 6 => 5];

    /** @return array{meses: int, mensual: int, subtotal: int, descuento_porcentaje: int, descuento: int, iva_porcentaje: int, iva: int, total: int} */
    public static function calcular(int $meses): array
    {
        $meses = max(1, min(self::MESES_MAXIMO, $meses));
        $mensual = (int) config('services.payphone.precio_centavos');
        $porcentajeIva = (int) config('services.payphone.iva');
        $porcentaje = 0;
        foreach (self::DESCUENTOS as $desde => $valor) {
            if ($meses >= $desde) {
                $porcentaje = $valor;
                break;
            }
        }

        $subtotal = $mensual * $meses;
        $descuento = (int) round($subtotal * $porcentaje / 100);
        $iva = (int) round(($subtotal - $descuento) * $porcentajeIva / 100);

        return [
            'meses'                => $meses,
            'mensual'              => $mensual,
            'subtotal'             => $subtotal,
            'descuento_porcentaje' => $porcentaje,
            'descuento'            => $descuento,
            'iva_porcentaje'       => $porcentajeIva,
            'iva'                  => $iva,
            'total'                => $subtotal - $descuento + $iva,
        ];
    }

    // Días que se activan: los del calendario y nunca menos de 30 por mes
    public static function dias(int $meses): int
    {
        $hoy = now()->startOfDay();

        return max(30 * $meses, (int) $hoy->diffInDays($hoy->copy()->addMonthsNoOverflow($meses)));
    }

    public static function plazo(int $meses): string
    {
        return match ($meses) {
            1       => '1 mes',
            12      => '1 año',
            default => $meses . ' meses',
        };
    }

    public static function dinero(int $centavos): string
    {
        return 'USD ' . number_format($centavos / 100, 2, ',', '.');
    }

    /**
     * Detalle del pago para los correos, línea por línea.
     *
     * @param array<string, int> $p lo que devuelve calcular()
     * @return array<string, ?string>
     */
    public static function detalle(array $p): array
    {
        return [
            'Plazo'         => self::plazo($p['meses']),
            'Valor'         => self::dinero($p['subtotal']) . ($p['meses'] > 1 ? ' (' . $p['meses'] . ' × ' . self::dinero($p['mensual']) . ')' : ''),
            'Descuento'     => $p['descuento'] ? '−' . self::dinero($p['descuento']) . ' (' . $p['descuento_porcentaje'] . ' %)' : null,
            'IVA ' . $p['iva_porcentaje'] . ' %' => self::dinero($p['iva']),
            'Total a pagar' => self::dinero($p['total']),
        ];
    }
}
