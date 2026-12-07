<!doctype html>
<html lang="pt-BR">
<body style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.5;">
    <p>{{ $texto }}</p>
    <p><a href="{{ $cobranca->urlPublica() }}" style="display:inline-block;background:#0f766e;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;">Ver cobrança e pagar por Pix</a></p>
    <p style="color:#6b7280;font-size:13px;">{{ $cobranca->empresa->nome }}</p>
</body>
</html>
