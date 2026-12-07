<?php

namespace App\Plugins\Cobrancas\Mail;

use App\Plugins\Cobrancas\Models\Cobranca;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class LembreteDeCobranca extends Mailable
{
    public function __construct(public Cobranca $cobranca, public string $tipo) {}

    public function envelope(): Envelope
    {
        $assunto = match ($this->tipo) {
            'antes' => 'Lembrete de vencimento',
            'dia' => 'Sua cobrança vence hoje',
            default => 'Cobrança em atraso',
        };

        return new Envelope(subject: $assunto.' — '.$this->cobranca->empresa->nome);
    }

    public function content(): Content
    {
        return new Content(view: 'plugins.cobrancas.emails.lembrete', with: ['texto' => $this->cobranca->mensagemLembrete($this->tipo)]);
    }
}
