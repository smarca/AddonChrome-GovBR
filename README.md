# JusGovBR - Seleção, Validação, Produtividade e Automação Inteligente

**JusGovBR** é uma extensão para navegadores baseados em Chromium (Google Chrome, Microsoft Edge, Brave - versão 116+ / Manifest V3), projetada para acelerar o trabalho diário de magistrados, assessores, servidores públicos, advogados e usuários avançados em sistemas judiciais, portais governamentais e qualquer página web ou visualizador de PDF.

---

## Principais Recursos

### 1. Seleção e Cópia Inteligente em 1 Clique
Clique sobre informações estruturadas em textos de leitura ou PDFs para selecioná-las, higienizá-las e copiá-las automaticamente:
- **Processos e Protocolos:** Numeração Única CNJ (`0991234-65.2024.4.01.4002`), processos SEI!, protocolos e referências de peças (`id 2297820154`, `fls. 123/130`).
- **Documentos e Cadastros:** CPF, CNPJ clássico e alfanumérico, PIS/PASEP, RG, OAB, CEP, placas veiculares (Mercosul e antigas) e passaportes.
- **Financeiro e Fiscal:** Valores em Reais (`R$ 1.500,00`), percentuais, linhas digitáveis FEBRABAN, chaves NF-e (44 dígitos) e chaves PIX / UUID.
- **Datas, Horários e Legislação:** Datas numéricas, datas com horário acoplado, datas por extenso, citações de leis, artigos e súmulas.
- **Captura por Rótulo e Espaço = 2 Cliques:** Clicar no rótulo (`id`, `fls.`, `CPF`, `CNPJ`, `art.`) ou no espaço entre termos compostos seleciona o bloco completo sem capturar pontuações indesejadas.
- **Ciclo de Expansão Contextual:** Cliques sucessivos expandem ou reduzem entre palavra/entidade, expressão composta, frase, parágrafo e bloco completo.

### 2. Validação Matemática e de Calendário Silenciosa
- **CPF e CNPJ (Clássico e Alfanumérico):** Conferência automática de dígitos verificadores (Módulo 11).
- **Processo Judicial CNJ:** Conferência oficial Módulo 97 (ISO 7064).
- **Datas e Horários:** Validação de anos bissextos, dias do mês e limites de hora/minuto/segundo.
- **Sem Poluição Visual:** Dados válidos recebem apenas um contorno discreto rápido; avisos âmbar aparecem somente quando há inconsistência, sem bloquear a cópia.

### 3. Atalhos de Produtividade e Colagem Inteligente
- **`Shift + Clique`:** Copia números de documentos e processos sem pontuação (com preenchimento de zeros à esquerda no CNJ quando aplicável).
- **`Ctrl + Alt + Clique`:** Modo Acumulador para coletar múltiplos itens espalhados pela página em uma lista única (com `Ctrl + Alt + Botão Direito` para desfazer o último).
- **`Alt + Clique`:** Copia o texto de botões, abas e links sem disparar a navegação.
- **`Esc` e `2x Esc`:** Limpa seleções/alertas (`1x`) ou alterna instantaneamente entre Somente Texto e Manter Formatação (`2x`).
- **`F1` (Assistente de IA) e `Ins + Ins` (Caixa Rápida):** Envia o trecho selecionado para o seu modelo de prompt ou abre a caixa de edição rápida.
- **Colagem em 2 Níveis e Filtro HTML (Níveis 0 a 4 + Regra de Ouro):** Cole a última ou a penúltima seleção (botão do meio / `Ctrl + botão do meio`), padronize ou limpe formatações em 5 níveis e mantenha sempre texto puro ao copiar uma palavra isolada ou dado verificável.

### 4. Perfis de Uso, Sincronização e Backup
- **Perfis Prontos e Personalizados:** Alterne rapidamente entre `Padrão`, `Trabalho`, `Casa`, `Estudo`, `Leitura / Pesquisa`, `Apresentação / Reunião` ou crie seus próprios perfis pelo popup ou pelas Opções.
- **Sincronização e Backup:** Sincronização automática na nuvem e exportação/importação completa em `.json` ou `.md`.

### 5. Estilos e Temas Personalizados, Anti-Ampulhetas e Mapeamento Visual (`CSS / XPath`)
- **Estilos e Temas por Site/URL:** Catálogo reutilizável de estilos visuais (bloqueio de cortinas de carregamento, minimização de modais, fluidez de cursor) com ativação individual e **lupa de inspeção** no popup mostrando apenas os seletores efetivamente afetados na página atual.
- **Inspetor Visual de Elementos:** Segure `Ctrl + Alt + Shift` (ou `Ctrl + Shift + Insert`) para inspecionar elementos em um painel centralizado e arrastável, e clique com o botão direito para criar regras personalizadas de comportamento (`Interface`, `SemiFlexível`, `Textual`, `Editável`).

### 6. Automação de Tarefas por Contextos (Beta) e Linguagem Marca
- **Studio Visual e Textual:** Editor completo para contextos por site, telas/subtelas, objetos, variáveis e fluxos escritos na linguagem **Marca**, com mapa visual (`Condensar`/`Ampliar` e `Horizontal`/`Vertical`).
- **Pacotes Externos Sequenciais:** Carregamento automático de pacotes `.md` e `.json` numerados (`1.md`, `2.md`... / `1.json`, `2.json`...) sem acoplar fluxos no código da extensão.
- **Execução Orientada a Eventos e Menu Dinâmico:** O menu de contexto na página exibe o submenu de execução apenas quando existe automação habilitada para o site atual; nas demais páginas, mostra apenas o atalho direto `Automação`.

### 7. Gerenciamento de Guias, Origens da Aba, Produtividade e Manutenção
- **Guias e Janelas:** Anti-duplicação, ordenação automática, agrupamento em Tab Groups, modo janela única, alternância rápida entre abas e detecção sob demanda de outros endereços/origens usados na página atual (com chips clicáveis no popup).
- **Produtividade & Bem-Estar:** Contadores diários de atividade, temporizador Pomodoro flexível e lembretes de pausa.
- **Tela Cheia Inteligente e Auto-Limpeza:** Controles de tela cheia e limpeza seletiva de cache e cookies antigos inativos.
- **Tema Nativo do Navegador:** Acompanha automaticamente os temas Claro e Escuro do Chrome (`color-scheme: light dark`), com camada compacta dedicada para popup, minipopups e Studio.

---

## Como Instalar no Navegador

1. Baixe ou clone este repositório:
   ```bash
   git clone https://github.com/smarca/AddonChrome-GovBR.git
   ```
2. Abra `chrome://extensions/` (ou `edge://extensions/`).
3. Ative a chave **Modo do desenvolvedor** (*Developer mode*) no canto superior direito.
4. Clique em **Carregar sem compactação** (*Load unpacked*) e selecione a pasta raiz do repositório (onde está o arquivo `manifest.json`).
5. Fixe o ícone do **JusGovBR** na barra do navegador para acesso rápido ao popup, Opções, Automação e Repositório.

---

## Estrutura do Repositório

```text
AddonChrome-GovBR/
├── manifest.json             # Manifesto da extensão (Manifest V3 - Chromium 159+)
├── README.md                 # Apresentação e guia de instalação
└── src/                      # Código-fonte modular da extensão (cada pasta possui seu MODULO.md)
    ├── cfg/                  # Service Worker, Offscreen Unificado, Side Panel, Popup, Opções, Onboarding e Suíte Debug
    ├── ico/                  # Ícones oficiais da extensão (16px, 48px, 128px)
    ├── lib/                  # Bibliotecas core (Concorrência em Raias, Comunicador, Interface, Sync UI 60 FPS, Offscreen, Injeção MV3)
    ├── lib-config/           # Gestão de configurações, perfis de uso, sincronização e ícone/menus
    ├── lib-constantes/       # Constantes compartilhadas e dicionários de validação
    ├── lib-seletor/          # Motor genérico de resolução de seletores (CSS, XPath, híbrido e cross-frame)
    ├── lib-verificadores/    # Validadores matemáticos e de calendário (CPF, CNPJ, CNJ, datas, horários)
    ├── mod/                  # Motor de Estilos e Temas Personalizados por site/URL
    ├── mod-XPath/            # Mapeamento manual visual (CSS/XPath) e inspetor em tempo real
    ├── mod-anti-ampulheta/   # Neutralização de cortinas de carregamento multissistema
    ├── mod-automate/         # Linguagem Marca (7 níveis, Matrizes [], 592 funções Pipe), Studio, Health Central, Watchdog Paralelo e Observer
    ├── mod-colar/            # Colagem inteligente, memória de 2 níveis e filtro HTML em 5 níveis
    ├── mod-copia/            # Seleção contextual em 1 clique, acumulador e contorno visual
    ├── mod-fullscreen/       # Controles e menu de tela cheia inteligente
    ├── mod-input/            # Atalhos de mouse/teclado, F1 IA e Caixa Rápida (Ins+Ins)
    ├── mod-manut/            # Auto-limpeza seletiva de cache e cookies inativos
    ├── mod-navegador/        # Guias, anti-duplicação, ordenação, Tab Groups, janela única e origens da aba
    └── mod-produt/           # Contadores diários, Pomodoro flexível e barra de bem-estar
```

---

## Autor e Contato

- **Projeto:** JusGovBR
- **Repositório:** https://github.com/smarca/AddonChrome-GovBR
- **Autor / Contato:** `smarca@gmail.com`
