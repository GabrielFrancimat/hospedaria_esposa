# Passo a passo para publicar o site

## 1. Netlify ligado ao GitHub (grátis)

1. Entre em https://app.netlify.com e faça login com a sua conta do GitHub.
2. Clique em **Add new project** > **Import an existing project** > **GitHub**.
3. Autorize o Netlify e escolha o repositório **hospedaria_esposa**.
4. Na tela de configuração, deixe tudo como está. O arquivo `netlify.toml` já diz que o site fica na pasta `site` e que não há build. Clique em **Deploy**.
5. Em **Project configuration** > **Change project name**, escreva `analuizatemporada`. O endereço vira https://analuizahospedagem.netlify.app

Se esse nome já estiver em uso, escolha outro e troque o endereço em 3 lugares: `site/index.html` (linhas `canonical`, `og:url` e `og:image`), `site/robots.txt` e `site/sitemap.xml`.

A partir daí, cada `git push` na branch main atualiza o site sozinho em cerca de 1 minuto.

**Teste:** abra o site no celular, monte um pedido e envie para o WhatsApp.

## 2. Google Search Console (aparecer na busca)

1. Entre em https://search.google.com/search-console e clique em **Adicionar propriedade**.
2. Escolha **Prefixo do URL** e cole `https://analuizahospedagem.netlify.app/`.
3. Para verificar, escolha **Tag HTML**. O Google mostra uma linha como `<meta name="google-site-verification" content="...">`. Cole essa linha no `site/index.html`, logo abaixo do `<title>`, faça commit e push, espere o Netlify publicar e clique em **Verificar**.
4. No menu **Sitemaps**, envie `sitemap.xml`.
5. Em **Inspeção de URL**, cole o endereço do site e clique em **Solicitar indexação**.

O site pode levar de alguns dias a algumas semanas para aparecer nas buscas.

## 3. Google Maps

O Google **não aceita** Perfil da Empresa para imóveis de temporada. A regra cita "Rental or for-sale properties such as vacation homes" entre os negócios que não podem ter perfil
(https://support.google.com/business/answer/13763036). Um perfil assim pode ser suspenso.

O que dá para fazer, de graça e dentro das regras:

1. **Link do Maps no site:** no Google Maps, procure o prédio ou o ponto de referência, toque em **Compartilhar** e copie o link. Na aba **Config** da planilha, adicione as linhas:
   - `localizacao` | texto curto, por exemplo "Centro de Fortaleza, a 10 minutos da Beira-Mar"
   - `mapa_link` | o link copiado
   O rodapé passa a mostrar "Ver no Google Maps". Se preferirem não expor o endereço exato, usem um ponto próximo e enviem o endereço completo só na confirmação.
2. **Airbnb e Booking:** os anúncios dessas plataformas já aparecem nas buscas de hospedagem do Google.

## 4. Domínio próprio (opcional, pago)

O endereço `.netlify.app` é grátis para sempre. Um domínio `.com.br` é comprado no https://registro.br, por cerca de R$ 40 por ano. Depois, ele é ligado no Netlify em **Domain management**, e o certificado HTTPS continua grátis.
