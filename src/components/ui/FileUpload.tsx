/**
 * @spec: US-007/US-008
 * @epic: EPIC-06
 * @phase: PHASE-06-2
 */

'use client';

import { useCallback, useState, useRef } from 'react';
import { useAppStore } from '@/stores/appStore';
import { useParseFiles } from '@/hooks/useParseFiles';
import type { TipoLote } from '@/types';

// ============================================================
// Configuração dos passos do wizard
// ============================================================

interface StepConfig {
  tipo: TipoLote;
  label: string;
  descricao: string;
  accept: string;
}

const STEPS: StepConfig[] = [
  {
    tipo: 'estoque_inicial_sped',
    label: 'Estoque Inicial',
    descricao: 'SPED EFD com registros H005/H010 (estoque inicial)',
    accept: '.txt',
  },
  {
    tipo: 'entrada_sped',
    label: 'Entradas (SPED)',
    descricao: 'SPED EFD com registros C100/C170 (entradas)',
    accept: '.txt',
  },
  {
    tipo: 'entrada_xml',
    label: 'Entradas (XML Importação)',
    descricao: 'XMLs de notas fiscais de importação (CFOP 3102)',
    accept: '.xml',
  },
  {
    tipo: 'saida_xml',
    label: 'Saídas (XML)',
    descricao: 'XMLs de notas fiscais de saída',
    accept: '.xml',
  },
  {
    tipo: 'inventario_esperado_sped',
    label: 'Inventário Esperado',
    descricao: 'SPED EFD com registros H005/H010 (inventário esperado)',
    accept: '.txt',
  },
];

const ANOS = ['2024', '2025', '2026', '2027'];

// ============================================================
// Componente principal
// ============================================================

interface FileUploadProps {
  onComplete?: () => void;
}

export function FileUpload({ onComplete }: FileUploadProps) {
  const [anoFiscal, setAnoFiscal] = useState('');
  const [currentStep, setCurrentStep] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [messages, setMessages] = useState<Map<number, { type: 'success' | 'error'; text: string }>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { parseFiles, isLoading } = useParseFiles();
  const addLote = useAppStore((s) => s.addLote);
  const lotes = useAppStore((s) => s.lotes);

  const step = STEPS[currentStep];

  // Lotes do step atual para este ano
  const stepLotes = lotes.filter((l) => l.tipo === step.tipo && l.anoFiscal === anoFiscal);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragIn = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragOut = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const files = Array.from(e.dataTransfer.files).filter((f) => {
        if (step.accept === '.xml') return f.name.endsWith('.xml');
        return f.name.endsWith('.txt');
      });

      if (files.length > 0) {
        setSelectedFiles((prev) => [...prev, ...files]);
      }
    },
    [step.accept]
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setSelectedFiles((prev) => [...prev, ...files]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || !anoFiscal) return;

    const results = await parseFiles(selectedFiles, step.tipo);

    let successCount = 0;
    for (const result of results) {
      if (result.success && result.items && result.periodo) {
        addLote({
          id: `${step.tipo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          tipo: step.tipo,
          nomeArquivo: result.fileName || 'arquivo',
          periodo: result.periodo,
          itens: result.items,
          anoFiscal,
          importadoEm: new Date().toISOString(),
        });
        successCount++;
      }
    }

    if (successCount > 0) {
      setMessages((prev) => new Map(prev).set(currentStep, { type: 'success', text: `${successCount} arquivo(s) importado(s)!` }));
      setSelectedFiles([]);
      // Avançar para o próximo passo automaticamente
      if (currentStep < STEPS.length - 1) {
        setTimeout(() => {
          setCurrentStep(currentStep + 1);
          setMessages(new Map());
        }, 800);
      }
    } else {
      const firstError = results.find((r) => r.error);
      setMessages((prev) => new Map(prev).set(currentStep, {
        type: 'error',
        text: firstError?.error || 'Nenhum arquivo foi processado.',
      }));
    }
  };

  const goPrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      setSelectedFiles([]);
      setMessages(new Map());
    }
  };

  // Tela de seleção de ano
  if (!anoFiscal) {
    return (
      <div className="bg-surface border border-border rounded-xl p-6 animate-fade-in">
        <h2 className="text-lg font-semibold text-foreground mb-2">Kardex Fiscal — Importação</h2>
        <p className="text-sm text-muted mb-6">Selecione o ano fiscal para iniciar a importação dos documentos.</p>

        <div className="flex flex-wrap gap-3">
          {ANOS.map((ano) => (
            <button
              key={ano}
              onClick={() => setAnoFiscal(ano)}
              className="px-6 py-3 border-2 border-border rounded-lg text-sm font-medium text-foreground hover:border-primary hover:bg-primary/5 cursor-pointer transition-colors"
            >
              {ano}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const currentMsg = messages.get(currentStep);

  return (
    <div className="bg-surface border border-border rounded-xl animate-fade-in overflow-hidden">
      {/* Header do wizard */}
      <div className="px-6 py-4 border-b border-border bg-surface-hover">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Importar Documentos — {anoFiscal}</h2>
            <p className="text-sm text-muted mt-1">Passo {currentStep + 1} de {STEPS.length}: {step.label}</p>
          </div>
          <button
            onClick={() => { setAnoFiscal(''); setCurrentStep(0); setSelectedFiles([]); }}
            className="text-xs text-muted hover:text-foreground cursor-pointer"
          >
            Trocar ano
          </button>
        </div>

        {/* Barra de progresso */}
        <div className="flex gap-1 mt-3">
          {STEPS.map((s, i) => {
            const hasData = lotes.some((l) => l.tipo === s.tipo && l.anoFiscal === anoFiscal);
            return (
              <div
                key={i}
                className={`flex-1 h-1.5 rounded-full transition-colors ${
                  i === currentStep
                    ? 'bg-primary'
                    : hasData
                      ? 'bg-success'
                      : 'bg-border'
                }`}
                title={s.label}
              />
            );
          })}
        </div>
      </div>

      {/* Conteúdo do step */}
      <div className="p-6">
        {/* Descrição do step */}
        <div className="mb-4">
          <p className="text-sm text-muted">{step.descricao}</p>
        </div>

        {/* Lista de notas já importadas neste step */}
        {stepLotes.length > 0 && (
          <div className="mb-4">
            <p className="text-xs font-semibold text-muted uppercase mb-2">Notas importadas ({stepLotes.length}):</p>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {stepLotes.map((lote) => (
                <div
                  key={lote.id}
                  className="flex items-center gap-2 bg-success/5 border border-success/20 rounded-lg px-3 py-2 text-sm"
                >
                  <span className="text-success text-lg">✓</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-foreground font-medium truncate">{lote.nomeArquivo}</p>
                    <p className="text-xs text-muted">{lote.periodo} · {lote.itens.length} item(ns)</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Drop zone */}
        <div
          onDragEnter={handleDragIn}
          onDragLeave={handleDragOut}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`
            border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
            ${isDragging
              ? 'border-primary bg-primary/5'
              : 'border-border hover:border-primary/50 hover:bg-surface-hover'
            }
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={step.accept}
            onChange={handleFileSelect}
            className="hidden"
          />
          <svg className="mx-auto h-8 w-8 text-muted-light mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="text-sm text-muted">
            Arraste arquivos aqui ou <span className="text-primary font-medium">clique para selecionar</span>
          </p>
          <p className="text-xs text-muted-light mt-1">Formato: {step.accept.toUpperCase()}</p>
        </div>

        {/* Lista de arquivos selecionados + botão importar */}
        {selectedFiles.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-medium text-muted mb-2">{selectedFiles.length} arquivo(s) selecionado(s):</p>
            <div className="max-h-32 overflow-y-auto space-y-1 mb-3">
              {selectedFiles.map((f, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 bg-surface-hover border border-border rounded-lg px-3 py-1.5 text-sm"
                >
                  <span className="text-foreground truncate flex-1">{f.name}</span>
                  <span className="text-muted-light text-xs">{(f.size / 1024).toFixed(1)}KB</span>
                  <button
                    onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                    className="text-danger hover:text-danger-hover cursor-pointer text-lg leading-none"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={handleUpload}
              disabled={isLoading}
              className="w-full px-5 py-2.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              {isLoading ? 'Processando...' : `Importar ${selectedFiles.length} arquivo(s)`}
            </button>
          </div>
        )}

        {/* Mensagem de sucesso/erro */}
        {currentMsg && (
          <div
            className={`mt-4 px-4 py-3 rounded-lg text-sm animate-fade-in ${
              currentMsg.type === 'success'
                ? 'bg-success/10 text-success border border-success/20'
                : 'bg-danger/10 text-danger border border-danger/20'
            }`}
          >
            {currentMsg.text}
          </div>
        )}

        {/* Navegação: apenas Voltar + Ver Kardex (último step) */}
        <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
          <button
            onClick={goPrev}
            disabled={currentStep === 0}
            className="px-4 py-2 text-sm text-muted hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            ← Voltar
          </button>

          {currentStep === STEPS.length - 1 && lotes.length > 0 && (
            <button
              onClick={() => {
                const store = useAppStore.getState();
                store.setActiveTab('confronto');
                onComplete?.();
              }}
              className="px-5 py-2 bg-success text-white text-sm font-medium rounded-lg hover:bg-success/90 cursor-pointer transition-colors"
            >
              Ver Kardex →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
