<?php

namespace App\Mail;

use App\Models\ConsultaTributaria;
use App\Models\Usuario;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Str;

class ConsultaPorFirmarMail extends Mailable {
    use Queueable, SerializesModels;

    public function __construct(
        public ConsultaTributaria $consulta,
        private Usuario $revisor,
        private string $pdf,
    ) {}

    public function envelope(): Envelope {
        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address($this->revisor->correo, $this->nombreRevisor())],
            subject: "Consulta lista para su firma: {$this->consulta->consultante->empresa} (CTC-{$this->consulta->id})",
        );
    }

    public function content(): Content
    {
        // Solo lo que escribió el cliente: el perfil de la empresa ya va en los datos
        $texto = preg_split('/\R\s*\R(?:Perfil de la empresa|Información adicional):[ \t]*\R/u', $this->consulta->consulta, 2)[0];

        return new Content(
            view: 'emails.consulta_por_firmar',
            with: [
                'cliente' => $this->consulta->consultante,
                'revisor' => $this->nombreRevisor(),
                'revisorCorreo' => $this->revisor->correo,
                'texto'   => Str::limit(trim($texto), 1500),
                'url'     => ConsultaTributaria::URL_SITIO . "/intranet?firmar={$this->consulta->id}",
            ],
        );
    }

    public function attachments(): array
    {
        return [
            Attachment::fromData(fn () => $this->pdf, "Borrador_sin_firma_CTC-{$this->consulta->id}.pdf")->withMime('application/pdf'),
        ];
    }

    private function nombreRevisor(): string
    {
        return trim("{$this->revisor->nombre} {$this->revisor->apellido}");
    }
}