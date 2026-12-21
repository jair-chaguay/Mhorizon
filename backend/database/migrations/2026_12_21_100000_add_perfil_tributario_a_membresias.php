<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Perfil tributario que el miembro llena una sola vez en el chat de consultoría (tipo de contribuyente,
// régimen y condiciones que aplican a su empresa). Ayuda al especialista a responder con precisión.
return new class extends Migration {
    public function up(): void {
        Schema::table('membresias', function (Blueprint $table) {
            $table->string('tipo_contribuyente', 160)->nullable()->after('ingresos');
            $table->string('regimen_tributario', 160)->nullable()->after('tipo_contribuyente');
            $table->json('condiciones')->nullable()->after('regimen_tributario');
        });
    }

    public function down(): void {
        Schema::table('membresias', function (Blueprint $table) {
            $table->dropColumn(['tipo_contribuyente', 'regimen_tributario', 'condiciones']);
        });
    }
};
