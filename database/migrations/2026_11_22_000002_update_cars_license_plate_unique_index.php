<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasIndex('cars', 'cars_license_plate_unique')) {
            Schema::table('cars', function (Blueprint $table): void {
                $table->dropUnique('cars_license_plate_unique');
            });
        }

        $driver = Schema::getConnection()->getDriverName();

        if (in_array($driver, ['sqlite', 'pgsql'], true)) {
            DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS cars_license_plate_active_unique ON cars (license_plate) WHERE deleted_at IS NULL');
        } else {
            Schema::table('cars', function (Blueprint $table): void {
                if (! Schema::hasIndex('cars', ['license_plate'])) {
                    $table->index('license_plate', 'cars_license_plate_index');
                }
            });
        }
    }

    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if (in_array($driver, ['sqlite', 'pgsql'], true)) {
            DB::statement('DROP INDEX IF EXISTS cars_license_plate_active_unique');
        } else {
            Schema::table('cars', function (Blueprint $table): void {
                if (Schema::hasIndex('cars', 'cars_license_plate_index')) {
                    $table->dropIndex('cars_license_plate_index');
                }
            });
        }

        Schema::table('cars', function (Blueprint $table): void {
            if (! Schema::hasIndex('cars', 'cars_license_plate_unique')) {
                $table->unique('license_plate', 'cars_license_plate_unique');
            }
        });
    }
};
