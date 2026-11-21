@extends('errors.layout')

@section('title', '403 Akses Ditolak')
@section('code', '403')
@section('heading', 'Akses Tidak Diizinkan')
@section('message', $exception->getMessage() ?: 'Maaf, peran akun Anda tidak memiliki izin untuk mengakses halaman atau tindakan ini.')
