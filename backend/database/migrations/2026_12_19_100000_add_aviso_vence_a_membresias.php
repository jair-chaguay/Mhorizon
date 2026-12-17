<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('membresias', function (Blueprint $table) {
            $table->timestamp('aviso_vence_at')->nullable()->after('aviso_fin_at');
        });
    }

    public function down(): void {
        Schema::table('membresias', function (Blueprint $table){
            $table->dropColumn('aviso_vence_at');
        });
    }
};