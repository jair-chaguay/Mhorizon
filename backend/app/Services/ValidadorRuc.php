<?php

namespace App\Services;

// Validador de RUC de la intranet (Directorio de clientes), en el servidor. Misma regla que frontend/src/validarRuc.ts:
// si cambia aquí, cambiarla allá. Es matemático (provincia, tipo de contribuyente y dígito verificador): no consulta al SRI.
class ValidadorRuc
{
    public static function valido(string $ruc): bool
    {
        if (!preg_match('/^\d{10}001$/', $ruc)) {
            return false;
        }
        $provincia = (int) substr($ruc, 0, 2);
        if ($provincia < 1 || $provincia > 24) {
            return false;
        }

        $tercero = (int) $ruc[2];

        return match (true) {
            $tercero < 6   => self::cedula($ruc),
            $tercero === 6 => self::entidadPublica($ruc),
            // Sociedades: el SRI ya emite RUC que no cumplen el Módulo 11, así que basta con la estructura
            $tercero === 9 => true,
            default        => false,
        };
    }

    // Persona natural: los 10 primeros dígitos son su cédula (Módulo 10)
    private static function cedula(string $ruc): bool
    {
        $suma = 0;
        for ($i = 0; $i < 9; $i++) {
            $valor = (int) $ruc[$i] * ($i % 2 === 0 ? 2 : 1);
            $suma += $valor >= 10 ? $valor - 9 : $valor;
        }

        return (10 - $suma % 10) % 10 === (int) $ruc[9];
    }

    // Entidad pública: el dígito verificador es el noveno (Módulo 11)
    private static function entidadPublica(string $ruc): bool
    {
        if ($ruc[9] !== '0') {
            return false;
        }
        $suma = 0;
        foreach ([3, 2, 7, 6, 5, 4, 3, 2] as $i => $coeficiente) {
            $suma += (int) $ruc[$i] * $coeficiente;
        }

        return (11 - $suma % 11) % 11 === (int) $ruc[8];
    }
}
