/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Verificadores Matemáticos
- Origem: src/lib-verificadores/lib-verificadores.js
- Hash: 08dfa00700a61b79156c94d7190943ef
- Sign: 9e3e0b3d7dd607fbee5584aa07c6a5075bbb6bdd985da3f44505384d3be70b1a
- ============================================================================ */

/*
 * BIBLIOTECA: JusGovBR Libs - Biblioteca Matemática de Verificação de Documentos e Datas
 *
 * @MAPA-IA:
 * - Arquivo: src/lib-verificadores/lib-verificadores.js
 * - Classe Exportada: JusGovVerificadores (self.JusGovVerificadores / window.JusGovVerificadores)
 * - Métodos Públicos: validarCPF, validarCNPJ, validarCNJ, validarNumeroBeneficioINSS, validarPIS,
 *   validarLinhaArrecadacaoTributos, validarBoletoBancario, validarData, validarHorario,
 *   validarBissexto, validarNumeroGenericoFallback, validarModulo10, validarModulo11, validarModulo97,
 *   calcularMatrizDeCNPJ, escaparTextoHtml, formatarRespostaErro, formatarRespostaWiki, formatarRespostaGenericaCinza
 * - Regras / Seções: Diretrizes 1/4/11/16, Seção 6.42, Seção 6.60, Seção 6.78 (BP-06 / ARQ-01), FEAT-169 (ADR-204)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica();
    } else {
        raiz.JusGovVerificadores = fabrica();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const NOMES_MESES = Object.freeze([
        '', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ]);

    const MAPA_MESES_TEXTO = Object.freeze({
        'janeiro': 1, 'jan': 1,
        'fevereiro': 2, 'fev': 2,
        'marco': 3, 'mar': 3, 'março': 3,
        'abril': 4, 'abr': 4,
        'maio': 5, 'mai': 5,
        'junho': 6, 'jun': 6,
        'julho': 7, 'jul': 7,
        'agosto': 8, 'ago': 8,
        'setembro': 9, 'set': 9,
        'outubro': 10, 'out': 10,
        'novembro': 11, 'nov': 11,
        'dezembro': 12, 'dez': 12
    });

    const DIAS_POR_MES_PADRAO = Object.freeze([
        0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31
    ]);

    const NOMES_DIAS_SEMANA = Object.freeze([
        'Domingo',
        'Segunda-feira',
        'Terça-feira',
        'Quarta-feira',
        'Quinta-feira',
        'Sexta-feira',
        'Sábado'
    ]);

    const LIMITE_DIAS_UTEIS_POPUP = 366;

    /* Obtém instância de JusGovLibCalendarioFeriados (ROOT-22 Safe-Delete: retorna null se ausente) e aquece hidratação */
    function obterCalendarioFeriadosAtivo() {
        const g = (typeof self !== 'undefined') ? self : ((typeof window !== 'undefined') ? window : null);
        if (!g) return null;
        let inst = g.JusGovInstanciaCalendarioFeriados || null;
        if (!inst && typeof g.JusGovLibCalendarioFeriados === 'function') {
            try {
                inst = new g.JusGovLibCalendarioFeriados();
                g.JusGovInstanciaCalendarioFeriados = inst;
            } catch (_) { return null; }
        }
        if (inst && typeof inst.inicializar === 'function') {
            try { const p = inst.inicializar(); if (p && typeof p.catch === 'function') p.catch(() => { }); } catch (_) { }
        }
        return inst;
    }

    function escaparTextoHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatarRespostaErro(tituloHtml, tituloPuro, dadoIncorreto, motivos) {
        const dadoLimpo = String(dadoIncorreto || '').trim();
        const listaMotivos = Array.isArray(motivos) ? motivos.slice(0, 3) : [];
        const linhasHtml = listaMotivos.map(m => `<div>- ${m}</div>`).join('');
        const linhasTexto = listaMotivos
            .map(m => `- ${m.replace(/&[a-zA-Z0-9#]+;/g, '')}`)
            .join('\n');

        const cabecalhoHtml = `<div style="margin-bottom:3px;color:#7c2d12;"><b>[${tituloHtml}]:</b> <u style="text-decoration:underline;font-weight:400;">${escaparTextoHtml(dadoLimpo)}</u> <span style="text-decoration:none;font-weight:700;color:#dc2626;">✗</span></div>`;
        const corpoHtml = `<div style="font-size:11.5px;font-weight:600;color:#9a3412;line-height:1.35;padding-left:1px;">${linhasHtml}</div>`;
        const htmlCompleto = `${cabecalhoHtml}${corpoHtml}`;
        const msgTexto = `[${tituloPuro}]: ${dadoLimpo} ✗\n${linhasTexto}`;

        return {
            valido: false,
            tipo: tituloPuro,
            msg: msgTexto,
            html: htmlCompleto,
            dado: dadoLimpo,
            motivos: listaMotivos
        };
    }

    /* FEAT-169: suporta destaque violeta exclusivo quando detalhes.ehFeriado === true (sem alterar nada quando não for feriado) */
    function formatarRespostaWiki(tipo, tituloDoc, dadoPrincipal, subtitulo, detalhes = {}) {
        const dadoLimpo = String(dadoPrincipal || '').trim();
        const subLimpo = String(subtitulo || '').trim();
        const rotuloDoc = tituloDoc ? `${escaparTextoHtml(tituloDoc)} ` : '';
        const ehFeriado = Boolean(detalhes && detalhes.ehFeriado);
        const ehFimDeSemana = Boolean(detalhes && detalhes.ehFimDeSemana);
        const corCabecalho = ehFeriado ? '#7e22ce' : (ehFimDeSemana ? '#0284c7' : '#15803d');
        const corSubtitulo = ehFeriado ? '#581c87' : (ehFimDeSemana ? '#075985' : '#166534');
        const linhasSub = subLimpo.split('\n').map(l => l.trim()).filter(Boolean);
        const linhasHtmlExtra = Array.isArray(detalhes && detalhes.linhasHtmlExtra) ? detalhes.linhasHtmlExtra : [];
        const subFormatadoHtml = linhasSub.map(l => `<div>${escaparTextoHtml(l)}</div>`).join('') + linhasHtmlExtra.join('');
        const cabecalhoHtml = `<div style="margin-bottom:3px;color:${corCabecalho};"><b>[${escaparTextoHtml(tipo)}]:</b> ${rotuloDoc}<u style="text-decoration:underline;font-weight:400;">${escaparTextoHtml(dadoLimpo)}</u> <span style="text-decoration:none;font-weight:700;">✓</span></div>`;
        const corpoHtml = `<div style="font-size:11.5px;font-weight:600;color:${corSubtitulo};line-height:1.35;padding-left:1px;">${subFormatadoHtml}</div>`;
        const htmlCompleto = `${cabecalhoHtml}${corpoHtml}`;
        const textoFeriadoLinha = (ehFeriado && detalhes && detalhes.feriadoLinhaTexto) ? `\n${detalhes.feriadoLinhaTexto}` : '';
        const msgTexto = `[${tipo}]: ${tituloDoc ? tituloDoc + ' ' : ''}${dadoLimpo} ✓\n${subLimpo}${textoFeriadoLinha}`;

        return {
            valido: true,
            ehWiki: true,
            tipo: tipo,
            tituloDoc: tituloDoc || '',
            msg: msgTexto,
            html: htmlCompleto,
            dado: dadoLimpo,
            subtitulo: subLimpo,
            detalhes: detalhes,
            ehFimDeSemana: ehFimDeSemana,
            ehFeriado: ehFeriado,
            ...detalhes
        };
    }

    function formatarRespostaGenericaCinza(listaValidacoes, dadoPrincipal) {
        const dadoLimpo = String(dadoPrincipal || '').trim();
        const linhasHtml = listaValidacoes.map(item => {
            const rotuloCalculo = escaparTextoHtml(item.tipoCalculo || 'Mod11');
            const valorExibicao = escaparTextoHtml(item.valorFormatado || dadoLimpo);
            return `<div style="margin-bottom:2px;line-height:1.35;"><b>[${rotuloCalculo}]:</b> <u style="text-decoration:underline;font-weight:400;">${valorExibicao}</u> <span style="text-decoration:none;font-weight:700;color:#16a34a;">✓</span></div>`;
        }).join('');

        const linhasTexto = listaValidacoes.map(item => {
            const rotuloCalculo = item.tipoCalculo || 'Mod11';
            const valorExibicao = item.valorFormatado || dadoLimpo;
            return `[${rotuloCalculo}]: ${valorExibicao} ✓`;
        }).join('\n');

        return {
            valido: true,
            ehWiki: true,
            ehGenericoCinza: true,
            tipo: 'Genérico',
            tituloDoc: '',
            msg: linhasTexto,
            html: linhasHtml,
            dado: dadoLimpo,
            subtitulo: '',
            listaValidacoes: listaValidacoes
        };
    }

    class JusGovVerificadores {
        constructor() {
            /* FEAT-169: Aquece instância de calendário de feriados de forma não-bloqueante no boot */
            obterCalendarioFeriadosAtivo();
        }

        static get NOMES_MESES() { return NOMES_MESES; }
        static get MAPA_MESES_TEXTO() { return MAPA_MESES_TEXTO; }
        static get DIAS_POR_MES_PADRAO() { return DIAS_POR_MES_PADRAO; }
        static get NOMES_DIAS_SEMANA() { return NOMES_DIAS_SEMANA; }

        escaparTextoHtml(str) { return escaparTextoHtml(str); }
        formatarRespostaErro(tituloHtml, tituloPuro, dadoIncorreto, motivos) {
            return formatarRespostaErro(tituloHtml, tituloPuro, dadoIncorreto, motivos);
        }
        formatarRespostaWiki(tipo, tituloDoc, dadoPrincipal, subtitulo, detalhes = {}) {
            return formatarRespostaWiki(tipo, tituloDoc, dadoPrincipal, subtitulo, detalhes);
        }
        formatarRespostaGenericaCinza(listaValidacoes, dadoPrincipal) {
            return formatarRespostaGenericaCinza(listaValidacoes, dadoPrincipal);
        }

        validarBissexto(ano) {
            const anoInt = ano | 0;
            return (anoInt % 4 === 0 && (anoInt % 100 !== 0 || anoInt % 400 === 0));
        }

        validarDataCalendario(dia, mes, ano) {
            const d = dia | 0;
            const m = mes | 0;
            const a = ano | 0;
            if (m < 1 || m > 12) return false;
            const ehBissexto = this.validarBissexto(a);
            const limite = (m === 2 && ehBissexto) ? 29 : DIAS_POR_MES_PADRAO[m];
            return (d >= 1 && d <= limite);
        }

        obterNomeDiaSemana(dia, mes, ano) {
            const dt = new Date(ano | 0, (mes | 0) - 1, dia | 0);
            return NOMES_DIAS_SEMANA[dt.getDay()] || 'Desconhecido';
        }

        /*
         * MÉTODO: validarData (FEAT-169 / ADR-204)
         * - Integra JusGovLibCalendarioFeriados para destaque de feriado (sem alterar nem indicar nada quando não for feriado),
         *   faixa inferior inteira com calendário de origem + descrição e contagem de dias úteis (-45d - 42u (...))
         *   exclusivamente para intervalos de até 366 dias (+/-).
         */
        validarData(dataStr) {
            const textoLimpo = String(dataStr || '').trim();
            let dia = 0;
            let mes = 0;
            let ano = 0;
            let anoDoisDigitos = false;

            const constantes = (typeof self !== 'undefined' && self.JusGovConstantes) || (typeof window !== 'undefined' && window.JusGovConstantes) || null;
            const rxPartesData = (constantes && constantes.REGEX_AUDITORIA && constantes.REGEX_AUDITORIA.PARTES_DATA)
                ? constantes.REGEX_AUDITORIA.PARTES_DATA
                : /^(?:data\s*[:\-]?\s*)?(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/i;

            const matchNum = textoLimpo.match(rxPartesData);
            if (matchNum) {
                dia = parseInt(matchNum[1], 10);
                mes = parseInt(matchNum[2], 10);
                ano = parseInt(matchNum[3], 10);
                anoDoisDigitos = (matchNum[3].length === 2);
            } else {
                const matchIso = textoLimpo.match(/^(?:data\s*[:\-]?\s*)?(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})/i);
                if (matchIso) {
                    ano = parseInt(matchIso[1], 10);
                    mes = parseInt(matchIso[2], 10);
                    dia = parseInt(matchIso[3], 10);
                    anoDoisDigitos = false;
                } else {
                    const rxDataExtenso = (constantes && constantes.REGEX_AUDITORIA && constantes.REGEX_AUDITORIA.DATA_EXTENSO_OU_ABREV)
                        ? constantes.REGEX_AUDITORIA.DATA_EXTENSO_OU_ABREV
                        : /(?:^|\b)(\d{1,2})\s+de\s+([a-zA-Z\u00C0-\u017F]{3,10})\s+de\s+(\d{2,4})(?:\b|$)/i;
                    const matchExt = textoLimpo.match(rxDataExtenso);
                    if (!matchExt) {
                        return { valido: true, tipo: 'DATA', msg: '' };
                    }
                    dia = parseInt(matchExt[1], 10);
                    const chaveMes = matchExt[2].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
                    mes = MAPA_MESES_TEXTO[chaveMes] || 0;
                    ano = parseInt(matchExt[3], 10);
                    anoDoisDigitos = (matchExt[3].length === 2);
                }
            }

            if (anoDoisDigitos) {
                ano = ano > 30 ? 1900 + ano : 2000 + ano;
            }

            const ehBissexto = this.validarBissexto(ano);
            const motivos = [];

            if (mes < 1 || mes > 12) {
                motivos.push(`Mês ${mes} inexistente no calendário`);
                if (dia < 1 || dia > 31) motivos.push('Dia incorreto');
                if (!ehBissexto) motivos.push('Não é ano bissexto');
                else motivos.push('Meses variam de 1 a 12');
                return formatarRespostaErro('Data Inválida', 'Data Invalida', textoLimpo, motivos);
            }

            const limiteDiasMes = (mes === 2 && ehBissexto) ? 29 : DIAS_POR_MES_PADRAO[mes];
            const nomeMes = NOMES_MESES[mes] || `Mês ${mes}`;

            if (dia < 1 || dia > limiteDiasMes) {
                if (mes === 2) {
                    if (dia === 29) {
                        motivos.push(`Fevereiro possui apenas 28 dias em ${ano}`);
                        motivos.push('Não é ano bissexto');
                        motivos.push('Dia 29 incorreto');
                    } else {
                        motivos.push(`Fevereiro possui no máximo ${limiteDiasMes} dias`);
                        motivos.push(`Dia incorreto (${dia})`);
                        if (!ehBissexto) motivos.push('Não é ano bissexto');
                    }
                } else if (limiteDiasMes === 30 && dia === 31) {
                    motivos.push(`${nomeMes} possui apenas 30 dias`);
                    motivos.push('Dia incorreto');
                } else {
                    motivos.push(`${nomeMes} possui apenas ${limiteDiasMes} dias`);
                    motivos.push('Dia incorreto');
                }
                return formatarRespostaErro('Data Inválida', 'Data Invalida', textoLimpo, motivos);
            }

            const dataObj = new Date(ano, mes - 1, dia);
            const diaSemanaIdx = dataObj.getDay();
            const nomeDiaSemana = NOMES_DIAS_SEMANA[diaSemanaIdx] || 'Dia da Semana';
            const ehFimDeSemana = (diaSemanaIdx === 0 || diaSemanaIdx === 6);

            const hojeLocal = new Date();
            hojeLocal.setHours(0, 0, 0, 0);
            const dataObjZeroHora = new Date(ano, mes - 1, dia, 0, 0, 0, 0);
            const ehDataFutura = dataObjZeroHora.getTime() > hojeLocal.getTime();
            const sufixoFuturo = ehDataFutura ? ' - Data Futura' : '';

            const dataIso = `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
            const hojeIso = `${String(hojeLocal.getFullYear()).padStart(4, '0')}-${String(hojeLocal.getMonth() + 1).padStart(2, '0')}-${String(hojeLocal.getDate()).padStart(2, '0')}`;

            /* FEAT-169: Consulta de feriado via LibCalendarioFeriados (silencioso quando não for feriado) */
            const cal = obterCalendarioFeriadosAtivo();
            const feriadoInfo = (cal && typeof cal.consultarFeriado === 'function') ? cal.consultarFeriado(dataIso) : null;
            const ehFeriado = Boolean(feriadoInfo && feriadoInfo.ehFeriado);
            const ehDiaUtil = !ehFimDeSemana && !ehFeriado;

            const descDiaPadrao = ehFeriado
                ? (ehFimDeSemana
                    ? `${nomeDiaSemana} (Final de Semana - Feriado${sufixoFuturo})`
                    : `${nomeDiaSemana} (Feriado${sufixoFuturo})`)
                : (ehFimDeSemana
                    ? `${nomeDiaSemana} (Final de Semana${sufixoFuturo})`
                    : `${nomeDiaSemana} (Dia Útil${sufixoFuturo})`);

            const matchHoraInterno = textoLimpo.match(/(?:[\s,]+(?:\p{L}s|a)?\s*([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(?:\s*(?:BRT|BRST|UTC|GMT))?)$/iu);
            const tipoFinal = matchHoraInterno ? 'Data e Horário' : 'Data';
            const descDia = matchHoraInterno
                ? `${descDiaPadrao} • Horário: ${matchHoraInterno[1]}:${matchHoraInterno[2]}${matchHoraInterno[3] ? ':' + matchHoraInterno[3] : ''}h`
                : descDiaPadrao;

            const dataPadronizada = `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${String(ano).padStart(4, '0')}`;
            const valorWikiPadronizado = matchHoraInterno
                ? `${dataPadronizada} ${String(matchHoraInterno[1]).padStart(2, '0')}:${matchHoraInterno[2]}${matchHoraInterno[3] ? ':' + matchHoraInterno[3] : ''}`
                : dataPadronizada;

            /* UX-109 + FEAT-169: Saldo de dias + dias úteis (-45d - 42u (...)) somente para intervalos de até 366 dias (+/-) */
            const diffDiasSaldo = Math.round((dataObjZeroHora.getTime() - hojeLocal.getTime()) / 86400000);
            const absDiff = Math.abs(diffDiasSaldo);
            let diasUteisSaldo = null;
            let feriadosPeriodo = [];
            if (diffDiasSaldo !== 0 && absDiff <= LIMITE_DIAS_UTEIS_POPUP && cal && typeof cal.contarDiasUteisEntre === 'function') {
                try { diasUteisSaldo = cal.contarDiasUteisEntre(hojeIso, dataIso, true); } catch (_) { diasUteisSaldo = null; }
                if (typeof cal.listarFeriadosEntre === 'function') {
                    try { feriadosPeriodo = cal.listarFeriadosEntre(hojeIso, dataIso); } catch (_) { feriadosPeriodo = []; }
                }
            }

            let linhaSaldoTexto = 'Hoje (0d)';
            let linhaSaldoHtml = '<div style="margin-top:2px;font-weight:600;color:#475569;">Hoje (0d)</div>';
            if (diffDiasSaldo !== 0) {
                const futuro = diffDiasSaldo > 0;
                const sinal = futuro ? '+' : '-';
                const corSinal = futuro ? '#2563eb' : '#dc2626';
                const dIni = futuro ? new Date(hojeLocal.getTime()) : new Date(dataObjZeroHora.getTime());
                const dFim = futuro ? new Date(dataObjZeroHora.getTime()) : new Date(hojeLocal.getTime());
                let anos = dFim.getFullYear() - dIni.getFullYear();
                let meses = dFim.getMonth() - dIni.getMonth();
                let diasR = dFim.getDate() - dIni.getDate();
                if (diasR < 0) {
                    meses -= 1;
                    diasR += new Date(dFim.getFullYear(), dFim.getMonth(), 0).getDate();
                }
                if (meses < 0) {
                    anos -= 1;
                    meses += 12;
                }
                /* Decomposicao completa em dias (d), semanas (s), meses (m) e anos (a) */
                const semanas = Math.floor(diasR / 7);
                const diasRem = diasR % 7;
                const partes = [];
                if (diasRem > 0) partes.push(`${diasRem}d`);
                if (semanas > 0) partes.push(`${semanas}s`);
                if (meses > 0) partes.push(`${meses}m`);
                if (anos > 0) partes.push(`${anos}a`);
                const temDecomp = (semanas > 0 || meses > 0 || anos > 0) && partes.length > 0;
                const temUteis = (typeof diasUteisSaldo === 'number');
                const absUteis = temUteis ? Math.abs(diasUteisSaldo) : 0;
                const partesSinalTxt = partes.map((pt) => `${sinal}${pt}`).join(', ');
                const partesSinalHtml = partes.map((pt) => `<span style="color:${corSinal};font-weight:700;">${sinal}</span><span>${pt}</span>`).join('<span style="color:#64748b;">, </span>');
                if (temUteis && temDecomp) {
                    linhaSaldoTexto = `${sinal}${absDiff}d (${sinal}${absUteis}u: ${partesSinalTxt})`;
                    linhaSaldoHtml = `<div style="margin-top:2px;font-weight:600;"><span style="color:${corSinal};font-weight:700;">${sinal}</span><span>${absDiff}d</span> <span style="color:#64748b;font-weight:600;">(</span><span style="color:${corSinal};font-weight:700;">${sinal}</span><span style="font-weight:700;">${absUteis}u</span><span style="color:#64748b;font-weight:600;">: </span>${partesSinalHtml}<span style="color:#64748b;font-weight:600;">)</span></div>`;
                } else if (temUteis) {
                    linhaSaldoTexto = `${sinal}${absDiff}d (${sinal}${absUteis}u)`;
                    linhaSaldoHtml = `<div style="margin-top:2px;font-weight:600;"><span style="color:${corSinal};font-weight:700;">${sinal}</span><span>${absDiff}d</span> <span style="color:#64748b;font-weight:600;">(</span><span style="color:${corSinal};font-weight:700;">${sinal}</span><span style="font-weight:700;">${absUteis}u</span><span style="color:#64748b;font-weight:600;">)</span></div>`;
                } else if (temDecomp) {
                    linhaSaldoTexto = `${sinal}${absDiff}d (${partesSinalTxt})`;
                    linhaSaldoHtml = `<div style="margin-top:2px;font-weight:600;"><span style="color:${corSinal};font-weight:700;">${sinal}</span><span>${absDiff}d</span> <span style="color:#64748b;font-weight:600;">(</span>${partesSinalHtml}<span style="color:#64748b;font-weight:600;">)</span></div>`;
                } else {
                    linhaSaldoTexto = `${sinal}${absDiff}d`;
                    linhaSaldoHtml = `<div style="margin-top:2px;font-weight:600;"><span style="color:${corSinal};font-weight:700;">${sinal}</span><span>${absDiff}d</span></div>`;
                }
            }

            const linhasExtra = [linhaSaldoHtml];
            let feriadoLinhaTexto = '';
            const blocosFaixaFer = [];
            if (ehFeriado) {
                const listaFer = (Array.isArray(feriadoInfo.feriados) && feriadoInfo.feriados.length > 0)
                    ? feriadoInfo.feriados
                    : [{ categoriaNome: feriadoInfo.categoriaNome || 'Feriado', descricao: feriadoInfo.descricao || 'Feriado' }];
                feriadoLinhaTexto = listaFer.map((f) => `[${f.categoriaNome || 'Feriado'}]: ${f.descricao || 'Feriado'}`).join(' • ');
                blocosFaixaFer.push(listaFer.map((f) => `<div style="white-space:nowrap;"><b>${escaparTextoHtml(f.categoriaNome || 'Feriado')}:</b> ${escaparTextoHtml(f.descricao || 'Feriado')}</div>`).join(''));
            }
            /* FEAT-173: Lista todos os feriados computados no periodo de dias uteis nas ultimas linhas do popup */
            const fersPeriodoFiltrados = Array.isArray(feriadosPeriodo)
                ? (ehFeriado ? feriadosPeriodo.filter((f) => f && f.dataIso !== dataIso) : feriadosPeriodo)
                : [];
            if (fersPeriodoFiltrados.length > 0) {
                const txtPer = fersPeriodoFiltrados.map((f) => `${f.dataBr} [${f.categoriaNome}]: ${f.descricao}`).join(' • ');
                feriadoLinhaTexto = feriadoLinhaTexto ? `${feriadoLinhaTexto}\nFeriados no período (${fersPeriodoFiltrados.length}): ${txtPer}` : `Feriados no período (${fersPeriodoFiltrados.length}): ${txtPer}`;
                const sepPer = blocosFaixaFer.length > 0 ? '<div style="margin-top:3px;padding-top:3px;border-top:1px dashed #c084fc;"></div>' : '';
                const linhasPerHtml = fersPeriodoFiltrados.map((f) => `<tr><td style="white-space:nowrap;padding:1px 6px 1px 0;font-weight:700;vertical-align:top;">${escaparTextoHtml(f.dataBr)}</td><td style="white-space:nowrap;padding:1px 8px 1px 0;font-weight:700;vertical-align:top;">${escaparTextoHtml(f.categoriaNome)}:</td><td style="white-space:nowrap;padding:1px 0;font-weight:500;vertical-align:top;">${escaparTextoHtml(f.descricao)}</td></tr>`).join('');
                blocosFaixaFer.push(`${sepPer}<div style="font-size:10px;opacity:0.85;margin-bottom:2px;">Feriados no período (${fersPeriodoFiltrados.length}):</div><table style="border-collapse:collapse;border:none;margin:0;padding:0;font-size:11px;line-height:1.3;color:inherit;"><tbody>${linhasPerHtml}</tbody></table>`);
            }
            if (blocosFaixaFer.length > 0) {
                linhasExtra.push(`<div data-jg-feriado-faixa="1" style="margin:5px -12px -6px -12px;padding:4px 12px;background:#f3e8ff;border-top:1px solid #d8b4fe;border-radius:0 0 5px 5px;color:#581c87;font-size:11px;font-weight:600;line-height:1.3;">${blocosFaixaFer.join('')}</div>`);
            }

            return formatarRespostaWiki(
                tipoFinal,
                '',
                valorWikiPadronizado,
                descDia,
                {
                    dia: dia,
                    mes: mes,
                    ano: ano,
                    dataIso: dataIso,
                    diaSemana: nomeDiaSemana,
                    diaSemanaIdx: diaSemanaIdx,
                    ehFimDeSemana: ehFimDeSemana,
                    ehFeriado: ehFeriado,
                    feriadoInfo: ehFeriado ? feriadoInfo : null,
                    feriadoLinhaTexto: feriadoLinhaTexto,
                    ehDiaUtil: ehDiaUtil,
                    ehDataFutura: ehDataFutura,
                    diffDias: diffDiasSaldo,
                    diasUteis: diasUteisSaldo, feriadosPeriodo: feriadosPeriodo,
                    saldoTexto: linhaSaldoTexto,
                    linhasHtmlExtra: linhasExtra,
                    horario: matchHoraInterno ? matchHoraInterno[0].trim() : null
                }
            );
        }

        validarHorario(horarioStr) {
            const textoLimpo = String(horarioStr || '').trim();
            const constantes = (typeof self !== 'undefined' && self.JusGovConstantes) || (typeof window !== 'undefined' && window.JusGovConstantes) || null;
            const rxPartes = (constantes && constantes.REGEX_AUDITORIA && constantes.REGEX_AUDITORIA.PARTES_HORARIO)
                ? constantes.REGEX_AUDITORIA.PARTES_HORARIO
                : /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
            const matchHora = textoLimpo.match(rxPartes);
            if (!matchHora) {
                return { valido: true, tipo: 'Horário', msg: '' };
            }

            const hora = parseInt(matchHora[1], 10);
            const minuto = parseInt(matchHora[2], 10);
            const segundo = matchHora[3] !== undefined ? parseInt(matchHora[3], 10) : null;
            const motivos = [];

            if (hora < 0 || hora > 23) motivos.push(`Hora incorreta (${hora}h): deve variar de 00 a 23`);
            if (minuto < 0 || minuto > 59) motivos.push(`Minuto incorreto (${minuto}min): deve variar de 00 a 59`);
            if (segundo !== null && (segundo < 0 || segundo > 59)) motivos.push(`Segundo incorreto (${segundo}s): deve variar de 00 a 59`);

            if (motivos.length > 0) {
                return formatarRespostaErro('Horário Inválido', 'Horario Invalido', textoLimpo, motivos);
            }

            return { valido: true, tipo: 'Horário', msg: '' };
        }
    }

    const _ext_JusGovVerificadores = [
        { g: 'JusGovLibVerificadoresDocs', p: './lib-verificadores-docs.js' },
        { g: 'JusGovLibVerificadoresBoletos', p: './lib-verificadores-boletos.js' }
    ];
    for (let i = 0; i < _ext_JusGovVerificadores.length; i++) {
        const it = _ext_JusGovVerificadores[i];
        const Cls = (typeof self !== 'undefined' && typeof self[it.g] === 'function')
            ? self[it.g]
            : ((typeof require === 'function') ? (() => { try { return require(it.p); } catch (_) { return null; } })() : null);
        if (Cls && typeof Cls.instalarEm === 'function') {
            Cls.instalarEm(JusGovVerificadores.prototype);
        }
    }

    Object.freeze(JusGovVerificadores.prototype);
    return Object.freeze(JusGovVerificadores);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_verificadores";
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0;
        let _seqSinal = 0;
        const _hashEvento = (txt) => {
            let h = 0x811c9dc5;
            const s = String(txt || '').slice(0, 240);
            for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
            return h.toString(16).padStart(8, '0');
        };
        const _despacharViaLocal = (ehAbort, msg, payload) => {
            try {
                const monObs = rootRes.JusGovInstanciaMonitorAutomateGlobal && rootRes.JusGovInstanciaMonitorAutomateGlobal.observer;
                if (monObs && typeof monObs.enviarComunicacao === 'function') {
                    const ackL = monObs.enviarComunicacao({ origem: MOD_ID, destino: ehAbort ? 'watchdog_paralelo' : 'health_central', acao: ehAbort ? 'registrar_fechamento_indevido' : 'relato_passivo', payload, eventoUid: payload.eventoUid, eventHash: payload.eventHash });
                    if (ackL && ackL.ok) return true;
                }
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    if (ehAbort && rootRes.JusGovInstanciaWatchdogParalelo && typeof rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido === 'function') {
                        rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido(MOD_ID, msg, payload);
                    }
                    return true;
                }
                return false;
            } catch (_) { return false; }
        };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), ehBugProprio: !(detalhes && detalhes.ehBugProprio === false), mensagem: msg, motivo: msg, eventHash, eventoUid }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (_despacharViaLocal(ehAbort, msg, payload)) return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try { chrome.runtime.sendMessage(Object.assign({ acao: ehAbort ? 'AUTOMATE_HEALTH_ABORT_MODULO' : 'AUTOMATE_HEALTH_REPORTAR_MODULO' }, payload), () => { if (chrome.runtime) void chrome.runtime.lastError; }); } catch (_) { }
                }
                return { ok: true, eventoUid, eventHash, transporte: 'ipc_failback' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/lib-verificadores/lib-verificadores.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx)
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
