# Autenticação da administração
A branch prepara autenticação por Supabase Auth para o usuário `featene`. Não há senha ou chave privilegiada no repositório.
1. No projeto Supabase da ANNAKÁ, habilite autenticação por e-mail/senha, desabilite cadastro público e crie manualmente um usuário confirmado com o alias `featene@annaka.inspira.dev.br` (ou um e-mail administrado e altere o alias no config). Defina a senha pelo painel de autenticação. Use senha forte e exclusiva.
2. Preencha `js/adminAuthConfig.js` com URL HTTPS do projeto, chave pública publishable/anon, e UUID do usuário criado. Nunca use service_role no frontend.
3. Valide login, senha incorreta, logout, expiração e acesso direto ao editor; depois mescle a branch na main e publique.
4. A sessão utiliza sessionStorage e valida o token no serviço de autenticação. Não há refresh automático; após expirar, exige novo login.
5. GitHub Pages continua público: código e dados estáticos são acessíveis, e o controle de interface não é autorização de servidor. O editor gera rascunhos locais; publicação ainda exige autenticação do GitHub. Para um CMS real, proteja operações de escrita no backend com RLS e políticas de administrador.
