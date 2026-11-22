<?php

namespace App\Policies;

use App\Models\Booking;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class BookingPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isOwner() || $user->isAdmin() || $user->isMarketing();
    }

    public function view(User $user, Booking $booking): Response
    {
        if ($user->isOwner() || $user->isAdmin()) {
            return Response::allow();
        }

        if ($user->isMarketing() && ($booking->user_id === null || $booking->user_id === $user->id)) {
            return Response::allow();
        }

        return Response::deny('Anda tidak memiliki izin untuk mengakses pesanan ini.');
    }

    public function viewDocument(User $user, Booking $booking): Response
    {
        if ($user->isOwner() || $user->isAdmin()) {
            return Response::allow();
        }

        if ($user->isMarketing() && ($booking->user_id === null || $booking->user_id === $user->id)) {
            return Response::allow();
        }

        return Response::deny('Anda tidak memiliki izin untuk mengakses dokumen sensitif transaksi ini.');
    }

    public function create(User $user): Response
    {
        if ($user->isAdmin() || $user->isMarketing()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional atau Marketing yang dapat membuat transaksi manual.');
    }

    public function verify(User $user, Booking $booking): Response
    {
        if (! $user->isMarketing() && ! $user->isAdmin()) {
            return Response::deny('Hanya staf Marketing atau Admin yang berwenang melakukan verifikasi dokumen.');
        }

        if ($user->isMarketing() && $booking->user_id !== null && $booking->user_id !== $user->id) {
            return Response::deny('Transaksi ini sudah diklaim dan ditangani oleh Marketing lain.');
        }

        if ($booking->checkIsLocked()) {
            return Response::deny('Transaksi ini sudah dikonfirmasi dan lunas sehingga dikunci untuk mencegah manipulasi.');
        }

        if (! in_array($booking->status, ['pending', 'waiting_admin'], true)) {
            return Response::deny('Verifikasi pesanan hanya dapat dilakukan pada pesanan berstatus Pesanan Baru atau Menunggu Konfirmasi Admin.');
        }

        return Response::allow();
    }

    public function confirm(User $user, Booking $booking): Response
    {
        if (! $user->isAdmin()) {
            return Response::deny('Hanya Admin Operasional yang berwenang mengonfirmasi pesanan.');
        }

        return Response::allow();
    }

    public function updateStatus(User $user, Booking $booking): Response
    {
        if (! $user->isAdmin()) {
            return Response::deny('Hanya Admin Operasional yang berwenang mengubah status pesanan.');
        }

        return Response::allow();
    }

    public function saveBast(User $user, Booking $booking): Response
    {
        if (! $user->isAdmin()) {
            return Response::deny('Hanya Admin Operasional yang berhak mencatat BAST dan kondisi armada.');
        }

        return Response::allow();
    }

    public function delete(User $user, Booking $booking): Response
    {
        if (! $user->isAdmin()) {
            return Response::deny('Hanya Admin Operasional yang berwenang menghapus pesanan.');
        }

        if ($booking->checkIsLocked()) {
            return Response::deny('Transaksi yang sudah dikonfirmasi dan lunas dikunci permanen dan tidak boleh dihapus.');
        }

        if (in_array($booking->status, ['ongoing', 'completed'], true)) {
            return Response::deny('Transaksi yang sedang berjalan (ongoing) atau sudah selesai (completed) tidak dapat dihapus demi menjaga integritas riwayat & keuangan.');
        }

        return Response::allow();
    }
}
