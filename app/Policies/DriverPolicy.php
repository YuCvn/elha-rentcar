<?php

namespace App\Policies;

use App\Models\Driver;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class DriverPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isOwner() || $user->isAdmin() || $user->isMarketing();
    }

    public function view(User $user, Driver $driver): Response
    {
        if ($user->isOwner() || $user->isAdmin() || $user->isMarketing()) {
            return Response::allow();
        }

        return Response::deny('Anda tidak memiliki izin untuk melihat data sopir.');
    }

    public function create(User $user): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang dapat menambahkan data sopir.');
    }

    public function update(User $user, Driver $driver): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang dapat mengubah data sopir.');
    }

    public function delete(User $user, Driver $driver): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang dapat mengarsipkan data sopir.');
    }

    public function restore(User $user, Driver $driver): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang dapat memulihkan data sopir.');
    }

    public function assign(User $user): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang berwenang menugaskan sopir.');
    }

    public function payCommission(User $user): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang berwenang mencatat pembayaran komisi sopir.');
    }
}
