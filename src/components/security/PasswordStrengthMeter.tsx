import { CheckCircle2, Circle } from 'lucide-react';
import { accountSecurityService } from '../../services/accountSecurityService';

interface PasswordStrengthMeterProps {
  password: string;
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const report = accountSecurityService.evaluatePasswordStrength(password);

  const barColor =
    report.score <= 1
      ? 'bg-[#DC2626]'
      : report.score === 2
        ? 'bg-[#EA580C]'
        : report.score === 3
          ? 'bg-[#EAB308]'
          : report.score === 4
            ? 'bg-[#F59E0B]'
            : 'bg-emerald-600';

  const labelColor =
    report.score <= 1
      ? 'text-[#DC2626]'
      : report.score === 2
        ? 'text-[#9A3412]'
        : report.score === 3
          ? 'text-[#854D0E]'
          : report.score === 4
            ? 'text-[#B45309]'
            : 'text-emerald-700';

  const criteria = [
    { key: 'minLength', label: 'Mínimo 8 caracteres', met: report.checks.minLength },
    { key: 'hasUpper', label: 'Una letra mayúscula (A-Z)', met: report.checks.hasUpper },
    { key: 'hasLower', label: 'Una letra minúscula (a-z)', met: report.checks.hasLower },
    { key: 'hasNumber', label: 'Un número (0-9)', met: report.checks.hasNumber },
    {
      key: 'hasSpecial',
      label: 'Un carácter especial (!@#$%*)',
      met: report.checks.hasSpecial,
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">Fortaleza de la contraseña</span>
        <span className={`font-semibold tabular-nums ${labelColor}`}>
          {password ? `${report.label} (${report.score}/5)` : 'Sin ingresar (0/5)'}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors ${
              report.score >= step ? barColor : 'bg-slate-200'
            }`}
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs pt-0.5">
        {criteria.map((item) => (
          <li
            key={item.key}
            className={`flex items-center gap-1.5 ${
              item.met ? 'text-emerald-700 font-medium' : 'text-slate-500'
            }`}
          >
            {item.met ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
