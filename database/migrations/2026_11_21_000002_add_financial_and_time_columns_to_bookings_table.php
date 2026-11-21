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
            if (! Schema::hasColumn('bookings', 'pickup_time')) {
                $table->string('pickup_time', 10)->default('08:00')->after('end_date');
            }
            if (! Schema::hasColumn('bookings', 'return_time')) {
                $table->string('return_time', 10)->default('08:00')->after('pickup_time');
            }
            if (! Schema::hasColumn('bookings', 'overtime_fee')) {
                $table->unsignedBigInteger('overtime_fee')->default(0)->after('driver_fee_total');
            }
            if (! Schema::hasColumn('bookings', 'dp_amount')) {
                $table->unsignedBigInteger('dp_amount')->nullable()->after('total_price');
            }
            if (! Schema::hasColumn('bookings', 'paid_amount')) {
                $table->unsignedBigInteger('paid_amount')->default(0)->after('dp_amount');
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
            $columns = array_filter(
                ['pickup_time', 'return_time', 'overtime_fee', 'dp_amount', 'paid_amount'],
                fn (string $col): bool => Schema::hasColumn('bookings', $col)
            );
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }
};
