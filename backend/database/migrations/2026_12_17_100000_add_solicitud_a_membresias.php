<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Por ahora el pago es manual: el cliente pide la activación, la renovación o más consultas, un asesor le envía
// la factura y, con el pago confirmado, el equipo activa el período desde la intranet. Aquí queda la solicitud
// pendiente para que la intranet la muestre en "Por atender".
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('membresias', function (Blueprint $table) {
            $table->string('solicitud_tipo', 20)->nullable()->after('notas');
            $table->timestamp('solicitud_at')->nullable()->after('solicitud_tipo');
        });
    }

    public function down(): void
    {
        Schema::table('membresias', function (Blueprint $table) {
            $table->dropColumn(['solicitud_tipo', 'solicitud_at']);
        });
    }
};
