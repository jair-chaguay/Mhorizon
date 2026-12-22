<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class SendOtpMail extends Mailable
{
    use Queueable, SerializesModels;

    public $codigo;
    public $nombre;

    public function __construct($codigo, $nombre = null)
    {
        $this->codigo = $codigo;
        $this->nombre = $nombre;
    }

    public function build()
    {
        return $this->from(config('mail.from.address'), 'MHORIZON')
                    ->subject('Su código de verificación de MHORIZON')
                    ->view('emails.otp'); 
    }
}