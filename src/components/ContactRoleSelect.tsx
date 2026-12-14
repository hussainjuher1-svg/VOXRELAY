import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown } from 'lucide-react';

/** Non-modal so opening the role menu never locks the page scrollbar or resizes the form. */
export function ContactRoleSelect({ value, onValueChange, isAr }: {
  value: string;
  onValueChange: (value: string) => void;
  isAr: boolean;
}) {
  const options = [
    { value: 'interpreter', label: isAr ? 'مترجم فوري مستقل' : 'Independent interpreter' },
    { value: 'organization', label: isAr ? 'مستشفى أو فريق لغات' : 'Clinic or language team' },
    { value: 'support', label: isAr ? 'شريك دعم وتشغيل' : 'Operations / support partner' },
  ];
  return (
    <DropdownMenu.Root modal={false} dir={isAr ? 'rtl' : 'ltr'}>
      <DropdownMenu.Trigger id="contact-audience" className="ui-select-trigger" aria-label={isAr ? 'الفئة / الدور' : 'Role'}>
        <span>{options.find((option) => option.value === value)?.label}</span>
        <span className="ui-select-chevron"><ChevronDown size={15} aria-hidden="true" /></span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="ui-select-content contact-role-menu" side="bottom" align="start" sideOffset={6} collisionPadding={12}>
          <DropdownMenu.RadioGroup value={value} onValueChange={onValueChange}>
            {options.map((option) => (
              <DropdownMenu.RadioItem key={option.value} value={option.value} className="ui-select-item">
                <span className="ui-select-item-label">{option.label}</span>
                <DropdownMenu.ItemIndicator className="ui-select-check"><Check size={14} aria-hidden="true" /></DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
