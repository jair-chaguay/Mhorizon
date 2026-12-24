<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('consultas_tributarias', function (Blueprint $table) {
            $table->timestamp('por_firmar_at')->nullable(); 
            $table->timestamp('firmado_at')->nullable();
            $table->string('firmado_por')->nullable(); 
    });
    }

    public function down(): void {
        Schema::table('consultas_tributarias', function (Blueprint $table) {
            $table->dropColumn(['por_firmar_at', 'firmado_at', 'firmado_por']);
        });
    }
};