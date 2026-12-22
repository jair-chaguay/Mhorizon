<?php

namespace App\Mail;

use App\Models\ConsultaTributaria;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class RespuestaConsultaMail extends Mailable
{
    use FirmaMilton, Queueable, SerializesModels;
    
    public function __construct(
        public ConsultaTributaria $consulta, private string $pdf
    ){}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: $this->remitente(),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: 'Respuesta a su ' . $this->descripcion() . ' N.º CTC-' . $this->consulta->id,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.respuesta_consulta',
            text: 'emails.respuesta_consulta_texto',
            with: [
                'consultante' => $this->consulta->consultante,
                'descripcion' => $this->descripcion(),
                'fecha' => $this->consulta->created_at->locale('es')->translatedFormat('j \d\e F \d\e Y'),
                'url'       => $this->consulta->urlSeguimiento(),
            ],
        );
    }

    // "consulta tributaria", "consulta contable"… o solo "consulta" si es de otro tema
    private function descripcion(): string
    {
        return $this->consulta->tipo === 'otros' ? 'consulta' : 'consulta ' . $this->consulta->tipoTexto();
    }

    public function attachments(): array
    {
        return [
            Attachment::fromData(fn () => $this->pdf, 'Informe_Consulta_CTC-' . $this->consulta->id . '.pdf')
                ->withMime('application/pdf'),
        ];
    }
}