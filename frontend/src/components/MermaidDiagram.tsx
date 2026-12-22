import React, { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';

let initialized = false;

export const MermaidDiagram: React.FC<{ code: string; className?: string }> = ({
  code,
  className = '',
}) => {
  const reactId = useId().replace(/[:]/g, '_');
  const [svg, setSvg] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const trimmed = (code || '').trim();
    if (!trimmed) {
      setSvg('');
      setFailed(false);
      return;
    }
    try {
      if (!initialized) {
        mermaid.initialize({
          startOnLoad: false,
          theme: 'base',
          themeVariables: {
            primaryColor: '#E9D5FF',
            primaryTextColor: '#31243E',
            primaryBorderColor: '#B80019',
            lineColor: '#31243E',
            secondaryColor: '#FCE7F3',
            tertiaryColor: '#D1FAE5',
            fontFamily: 'Nunito, sans-serif',
          },
          securityLevel: 'strict',
        });
        initialized = true;
      }
      mermaid
        .render(`mermaid_${reactId}_${Date.now()}`, trimmed)
        .then((res) => {
          if (active) {
            setSvg(res.svg);
            setFailed(false);
          }
        })
        .catch(() => {
          if (active) {
            setFailed(true);
            setSvg('');
          }
        });
    } catch {
      if (active) setFailed(true);
    }
    return () => {
      active = false;
    };
  }, [code, reactId]);

  if (!code?.trim()) return null;

  if (failed || !svg) {
    return (
      <div
        className={`rounded-2xl border border-soft-lavender bg-warm-cream/80 p-3 text-xs font-mono text-dark-plum whitespace-pre-wrap ${className}`}
      >
        <div className="mb-1 text-[10px] font-heading font-bold uppercase tracking-wider text-klh-red">
          Flow Diagram
        </div>
        {code}
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-soft-lavender bg-white/95 p-3 overflow-x-auto flex items-center justify-center ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};
