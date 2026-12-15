import { useState } from 'react';
import { evaluateExpression, formatMoneyValue, roundMoney } from '../lib/calculator';
import { MAX_AMOUNT } from '../lib/validation';

/** 弹窗内的简易计算器：四则运算，“确认填入”把结果写回金额。 */
export function Calculator({
  initial,
  onConfirm,
  onClose,
}: {
  initial?: string;
  onConfirm: (value: number) => void;
  onClose?: () => void;
}) {
  const [expression, setExpression] = useState(() => {
    const value = (initial ?? '').trim();
    return /^\d+(\.\d{1,2})?$/.test(value) ? value : '';
  });
  const [result, setResult] = useState<number | null>(null);
  const [error, setError] = useState('');

  const digit = (value: string) => {
    setError('');
    if (result !== null) {
      setResult(null);
      setExpression(value);
      return;
    }
    setExpression((prev) => prev + value);
  };

  const dot = () => {
    setError('');
    if (result !== null) {
      setResult(null);
      setExpression('0.');
      return;
    }
    if (!expression) {
      setExpression('0.');
      return;
    }
    if (/[+\-×÷]$/.test(expression)) {
      setExpression(`${expression}0.`);
      return;
    }
    const lastNumber = expression.split(/[+\-×÷]/).pop() ?? '';
    if (lastNumber.includes('.')) {
      return;
    }
    setExpression(`${expression}.`);
  };

  const operator = (value: string) => {
    setError('');
    let base = expression;
    if (result !== null) {
      base = formatMoneyValue(result);
      setResult(null);
    }
    if (!base) {
      return;
    }
    const last = base.slice(-1);
    if (last === '.') {
      base = base.slice(0, -1);
    } else if (/[+\-×÷]/.test(last)) {
      base = base.slice(0, -1);
    }
    setExpression(`${base}${value}`);
  };

  const backspace = () => {
    setError('');
    if (result !== null) {
      setResult(null);
      return;
    }
    setExpression((prev) => prev.slice(0, -1));
  };

  const clear = () => {
    setExpression('');
    setResult(null);
    setError('');
  };

  const calculate = () => {
    const value = evaluateExpression(expression.replace(/\.$/, ''));
    if (value === null) {
      setResult(null);
      setError('表达式无效或除数为 0');
      return;
    }
    if (value < 0) {
      setResult(value);
      setError('结果不能为负数');
      return;
    }
    if (value > MAX_AMOUNT) {
      setResult(value);
      setError('结果超出上限 999999999999.99');
      return;
    }
    setResult(roundMoney(value));
    setError('');
  };

  const confirm = () => {
    if (result === null || error) {
      return;
    }
    onConfirm(roundMoney(result));
  };

  return (
    <section className="calculator" role="group" aria-label="计算器">
      <div className="calc-head">
        <span>简易计算器</span>
        {onClose ? (
          <button type="button" className="link-btn" onClick={onClose}>
            收起
          </button>
        ) : null}
      </div>

      <div className="calc-display" aria-live="polite">
        <span className="calc-expression">{expression || '0'}</span>
        <strong className="calc-result">{result !== null ? formatMoneyValue(result) : '—'}</strong>
      </div>

      <div className="calc-grid">
        <button type="button" className="calc-key" onClick={() => digit('7')}>7</button>
        <button type="button" className="calc-key" onClick={() => digit('8')}>8</button>
        <button type="button" className="calc-key" onClick={() => digit('9')}>9</button>
        <button type="button" className="calc-key operator" aria-label="除" onClick={() => operator('÷')}>÷</button>

        <button type="button" className="calc-key" onClick={() => digit('4')}>4</button>
        <button type="button" className="calc-key" onClick={() => digit('5')}>5</button>
        <button type="button" className="calc-key" onClick={() => digit('6')}>6</button>
        <button type="button" className="calc-key operator" aria-label="乘" onClick={() => operator('×')}>×</button>

        <button type="button" className="calc-key" onClick={() => digit('1')}>1</button>
        <button type="button" className="calc-key" onClick={() => digit('2')}>2</button>
        <button type="button" className="calc-key" onClick={() => digit('3')}>3</button>
        <button type="button" className="calc-key operator" aria-label="减" onClick={() => operator('-')}>−</button>

        <button type="button" className="calc-key" onClick={() => digit('0')}>0</button>
        <button type="button" className="calc-key" aria-label="小数点" onClick={dot}>.</button>
        <button type="button" className="calc-key action" aria-label="退格" onClick={backspace}>⌫</button>
        <button type="button" className="calc-key operator" aria-label="加" onClick={() => operator('+')}>+</button>

        <button type="button" className="calc-key action wide" aria-label="清空" onClick={clear}>C</button>
        <button type="button" className="calc-key equals wide" aria-label="等于" onClick={calculate}>=</button>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        className="btn btn-primary calc-confirm"
        disabled={result === null || Boolean(error)}
        onClick={confirm}
      >
        确认填入
      </button>
    </section>
  );
}
