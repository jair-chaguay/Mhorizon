<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('membresias', function (Blueprint $table) {
            $table->string('actividad_economica')->nullable()->after('perfil');
            $table->string('ingresos', 50)->nullable()->after('actividad_economica');
            $table->text('info_adicional')->nullable()->after('ingresos');
        });
    }
    
    public function down(): void {
        Schema::table('membresias', function(Blueprint $table){
            $table->dropColumn(['actividad_economica', 'ingresos', 'info_adicional']);
        });
    }
};