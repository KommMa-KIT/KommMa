/**
 * NumberInputField.tsx
 *
 * Redux-connected numeric input field with German number formatting
 * (thousands separator ".", decimal separator ","). Formatting, caret handling
 * and pasting are delegated to react-number-format; the store always holds
 * a plain number, never the formatted text. Empty input is treated as null
 * (unset) rather than zero, keeping unset fields consistent with other field
 * types. Non-numeric input is rejected by the formatter.
 * Provides stepper controls (arrow keys and up/down buttons inside the field)
 * that increment or decrement the value by a fixed step.
 * Renders in a muted style when the value originates from an external source,
 * and displays an inline validation error when one is present.
 */

import { ChevronDown, ChevronUp } from 'lucide-react';
import { NumericFormat, OnValueChange } from 'react-number-format';
import { useDispatch, useSelector } from 'react-redux';
import { InputFieldDefinition } from '../../../types/inputTypes';
import { setInput, selectFieldSource } from '../../../store/CommunitySlice';
import { selectValidationError, clearValidationError } from '../../../store/UISlice';

// --- Types ---

interface NumberInputFieldProps {
  field: InputFieldDefinition;
  /** Currently stored numeric value; null when the field has not yet been answered. */
  value: number | null;
}

// --- Constants ---

/** Amount added or subtracted per arrow key press or button click. */
const STEP = 1;

// --- Component ---

/**
 * NumberInputField
 *
 * Sections:
 *  - Redux state (source, validation error)
 *  - commitValue — shared dispatch logic for typed and stepped values
 *  - handleValueChange — converts the formatter's parsed value and dispatches to the store
 *  - handleStep / handleKeyDown — increment and decrement via buttons and arrow keys
 *  - Styled <NumericFormat> input with inset stepper buttons, optional unit label and validation error
 */
const NumberInputField = ({ field, value }: NumberInputFieldProps) => {
  const dispatch = useDispatch();

  /** Active validation error message for this field, or undefined if none. */
  const validationError = useSelector(selectValidationError(field.id));

  /** Community/external source attached to this field, if any. */
  const source = useSelector(selectFieldSource(field.id));

  /** True when an external source is providing this field's value. */
  const hasSource = !!source;

  // --- Handlers ---

  /**
   * Dispatches a new value to the store as a user input and clears any
   * validation error once a valid number is set.
   */
  const commitValue = (newValue: number | null) => {
    dispatch(setInput({ id: field.id, value: newValue, userInput: true }));

    if (newValue !== null && validationError) {
      dispatch(clearValidationError(field.id));
    }
  };

  /**
   * Receives the parsed value from the formatter and dispatches it to the store.
   *
   * Three cases are handled:
   *  1. Programmatic change → ignored; only user edits are dispatched, which
   *     prevents update loops when the value prop is synced back into the input.
   *  2. Empty input         → dispatches null so the field is treated as unset.
   *  3. Valid number        → dispatches the parsed float and clears any validation error.
   */
  const handleValueChange: OnValueChange = (values, sourceInfo) => {
    if (sourceInfo.source !== 'event') return;

    commitValue(values.floatValue ?? null);
  };

  /**
   * Adds the given delta to the current value. An unset field starts from 0.
   * The result is rounded to avoid floating-point artefacts such as 0.1 + 0.2.
   */
  const handleStep = (delta: number) => {
    const next = (value ?? 0) + delta;
    commitValue(Math.round(next * 1e10) / 1e10);
  };

  /** Maps the ArrowUp / ArrowDown keys to increment / decrement. */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleStep(STEP);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleStep(-STEP);
    }
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        {/* Positioning context for the stepper buttons, which sit inside the input's right edge */}
        <div className="relative flex-1">
          <NumericFormat
            /* Null is mapped to an empty string so the input renders as blank rather than "0". */
            value={value ?? ''}
            onValueChange={handleValueChange}
            onKeyDown={handleKeyDown}
            /* German display format: 1.234.567,89 */
            thousandSeparator="."
            decimalSeparator=","
            /* Also accept "." as decimal input (e.g. numpad), treated like ",". */
            allowedDecimalSeparators={[',', '.']}
            allowNegative
            inputMode="decimal"
            /* Right padding reserves space so the text never runs underneath the buttons. */
            className={`
              w-full pl-3 pr-8 py-2 border rounded-lg
              focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent
              ${hasSource
                ? 'bg-gray-100 text-gray-600 border-gray-300'
                : 'bg-white border-gray-300'
              }
              ${validationError ? 'border-red-500' : ''}
            `}
          />

          {/* Stepper buttons — excluded from the tab order so keyboard users rely on the arrow keys */}
          <div className="absolute inset-y-0 right-1 flex flex-col justify-center">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(STEP)}
              className="p-0.5 text-gray-500 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
              aria-label="Erhöhen"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(-STEP)}
              className="p-0.5 text-gray-500 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
              aria-label="Verringern"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Unit label — only rendered when the field definition includes a unit */}
        {field.unit && (
          <span className="text-sm text-gray-600 whitespace-nowrap">
            {field.unit}
          </span>
        )}
      </div>

      {/* Inline validation error — only rendered when a message is present */}
      {validationError && (
        <p className="mt-1 text-xs text-red-600">{validationError}</p>
      )}
    </div>
  );
};

export default NumberInputField;