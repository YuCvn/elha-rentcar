<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('bookings')) {
            return;
        }

        Schema::table('bookings', function (Blueprint $table) {
            if (! Schema::hasColumn('bookings', 'penalty_fee')) {
                $table->unsignedBigInteger('penalty_fee')->default(0)->after('overtime_fee');
            }
            if (! Schema::hasColumn('bookings', 'security_deposit')) {
                $table->unsignedBigInteger('security_deposit')->default(0)->after('paid_amount');
            }
            if (! Schema::hasColumn('bookings', 'deposit_status')) {
                $table->string('deposit_status', 20)->default('none')->after('security_deposit');
            }
            if (! Schema::hasColumn('bookings', 'initial_odometer')) {
                $table->unsignedInteger('initial_odometer')->nullable()->after('deposit_status');
            }
            if (! Schema::hasColumn('bookings', 'final_odometer')) {
                $table->unsignedInteger('final_odometer')->nullable()->after('initial_odometer');
            }
            if (! Schema::hasColumn('bookings', 'initial_fuel_level')) {
                $table->string('initial_fuel_level', 30)->nullable()->after('final_odometer');
            }
            if (! Schema::hasColumn('bookings', 'final_fuel_level')) {
                $table->string('final_fuel_level', 30)->nullable()->after('initial_fuel_level');
            }
            if (! Schema::hasColumn('bookings', 'handover_photo_url')) {
                $table->string('handover_photo_url')->nullable()->after('final_fuel_level');
            }
            if (! Schema::hasColumn('bookings', 'return_photo_url')) {
                $table->string('return_photo_url')->nullable()->after('handover_photo_url');
            }
            if (! Schema::hasColumn('bookings', 'handover_notes')) {
                $table->text('handover_notes')->nullable()->after('return_photo_url');
            }
            if (! Schema::hasColumn('bookings', 'damage_notes')) {
                $table->text('damage_notes')->nullable()->after('handover_notes');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasTable('bookings')) {
            return;
        }

        Schema::table('bookings', function (Blueprint $table) {
            $columns = array_filter([
                'penalty_fee',
                'security_deposit',
                'deposit_status',
                'initial_odometer',
                'final_odometer',
                'initial_fuel_level',
                'final_fuel_level',
                'handover_photo_url',
                'return_photo_url',
                'handover_notes',
                'damage_notes',
            ], fn (string $col): bool => Schema::hasColumn('bookings', $col));

            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }
};
