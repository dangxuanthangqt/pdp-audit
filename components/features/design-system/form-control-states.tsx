'use client';

import { useState, type ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { DemoCard, StateExample } from './design-system-section';

// Input, Select, Combobox and Checkbox, one example per state (client file: the Combobox examples hold a value). Fields sit gap-y-5 apart like a real form (D9), the state
// label above each example, never in the hint/error slot under the field.

const FOCUS = 'border-focus ring-2 ring-focus';

function Field({ id, label, children, hint }: { id: string; label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={id} className="w-fit text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
      <p className="min-h-4 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

const SEASON_OPTIONS = [
  { value: '', label: 'Tất cả mùa' },
  { value: 'xmas-2026', label: 'Giáng sinh 2026' },
  { value: 'xmas-2025', label: 'Giáng sinh 2025' },
  { value: 'tet-2027', label: 'Tết Nguyên Đán 2027' },
  { value: 'valentine-2027', label: 'Valentine 2027' },
  { value: 'mothers-2026', label: 'Ngày của Mẹ 2026' },
  { value: 'fathers-2026', label: 'Ngày của Cha 2026' },
  { value: 'easter-2026', label: 'Lễ Phục sinh 2026' },
  { value: 'halloween-2026', label: 'Halloween 2026' },
  { value: 'thanks-2026', label: 'Lễ Tạ ơn 2026' },
  { value: 'wedding', label: 'Đám cưới và kỷ niệm' },
  { value: 'birthday', label: 'Sinh nhật' },
];

function SeasonCombobox({ id, initial, disabled }: { id: string; initial: string; disabled?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <Combobox
      id={id}
      value={value}
      onChange={setValue}
      options={SEASON_OPTIONS}
      placeholder="Chọn mùa…"
      searchPlaceholder="Tìm mùa"
      emptyText="Không tìm thấy mùa nào"
      disabled={disabled}
    />
  );
}

export function FormControlStates() {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <DemoCard title="Ô nhập">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <StateExample label="Thường">
            <Field id="ds-input-normal" label="Collection">
              <Input id="ds-input-normal" placeholder="Handle hoặc đường dẫn" />
            </Field>
          </StateExample>
          <StateExample label="Đang gõ" demoState="focus">
            <Field id="ds-input-focus" label="Ghi chú">
              <Input id="ds-input-focus" defaultValue="Giá trên site lệch Odoo 2 đô" className={FOCUS} />
            </Field>
          </StateExample>
          <StateExample label="Lỗi" demoState="error">
            <Field id="ds-input-error" label="Collection" hint={<span className="text-error-text">Nhập handle hoặc đường dẫn collection.</span>}>
              <Input id="ds-input-error" defaultValue="holiday card packs" aria-invalid />
            </Field>
          </StateExample>
          <StateExample label="Khoá" demoState="disabled">
            <Field id="ds-input-disabled" label="Collection" hint="Đang quét, chờ job xong.">
              <Input id="ds-input-disabled" defaultValue="holiday-card-packs" disabled />
            </Field>
          </StateExample>
        </div>
      </DemoCard>
      <DemoCard title="Select (gốc của trình duyệt, đóng thì giống ô nhập)">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <StateExample label="Thường">
            <Field id="ds-select-normal" label="Review">
              <Select id="ds-select-normal" defaultValue="">
                <option value="">Chưa review</option>
                <option value="OK">Ổn</option>
                <option value="NEEDS_FIX">Cần sửa</option>
              </Select>
            </Field>
          </StateExample>
          <StateExample label="Focus bàn phím" demoState="focus">
            <Field id="ds-select-focus" label="Mùa">
              <Select id="ds-select-focus" defaultValue="xmas" className={FOCUS}>
                <option value="xmas">Giáng sinh 2026</option>
              </Select>
            </Field>
          </StateExample>
          <StateExample label="Khoá" demoState="disabled">
            <Field id="ds-select-disabled" label="Review">
              <Select id="ds-select-disabled" defaultValue="OK" disabled>
                <option value="OK">Ổn</option>
              </Select>
            </Field>
          </StateExample>
        </div>
      </DemoCard>
      <DemoCard title="Combobox (danh sách dài, có ô tìm; đóng thì giống ô nhập)" className="lg:col-span-2">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-3">
          <StateExample label="Thường (bấm để mở, gõ để lọc)">
            <Field id="ds-combobox-normal" label="Mùa" hint="Gõ “giang sinh” vẫn ra “Giáng sinh”.">
              <SeasonCombobox id="ds-combobox-normal" initial="" />
            </Field>
          </StateExample>
          <StateExample label="Đã chọn">
            <Field id="ds-combobox-selected" label="Mùa">
              <SeasonCombobox id="ds-combobox-selected" initial="tet-2027" />
            </Field>
          </StateExample>
          <StateExample label="Khoá" demoState="disabled">
            <Field id="ds-combobox-disabled" label="Mùa" hint="Đang quét, chờ job xong.">
              <SeasonCombobox id="ds-combobox-disabled" initial="xmas-2026" disabled />
            </Field>
          </StateExample>
        </div>
      </DemoCard>
      <DemoCard title="Checkbox (tô trung tính, không màu nhấn)" className="lg:col-span-2">
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 xl:grid-cols-6">
          <StateExample label="Chưa chọn">
            <Checkbox aria-label="Chọn sản phẩm mẫu 1" />
          </StateExample>
          <StateExample label="Rê" demoState="hover">
            <Checkbox aria-label="Chọn sản phẩm mẫu 2" className="border-foreground" />
          </StateExample>
          <StateExample label="Đã chọn" demoState="checked">
            <Checkbox aria-label="Chọn sản phẩm mẫu 3" defaultChecked />
          </StateExample>
          <StateExample label="Một phần" demoState="indeterminate">
            <Checkbox aria-label="Chọn tất cả sản phẩm" indeterminate />
          </StateExample>
          <StateExample label="Focus bàn phím" demoState="focus">
            <Checkbox aria-label="Chọn sản phẩm mẫu 4" className="outline-2 outline-offset-2 outline-ring" />
          </StateExample>
          <StateExample label="Khoá" demoState="disabled">
            <Checkbox aria-label="Chọn sản phẩm mẫu 5" disabled defaultChecked />
          </StateExample>
        </div>
      </DemoCard>
    </div>
  );
}
