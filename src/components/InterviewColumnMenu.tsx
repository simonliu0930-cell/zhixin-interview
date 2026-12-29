import * as Menu from '@radix-ui/react-dropdown-menu';
import { Check, CircleAlert, Columns3, Pin } from 'lucide-react';
import type {
  FieldColumnKey,
  RosterColumn,
  RosterColumnKey,
  RosterFieldColumn,
} from '../lib/rosterColumns';
import { ROSTER_GROUP_ORDER } from '../lib/rosterColumns';
import { Button } from './ui/button';

/** 名单列设置：控制附加字段显隐，并统一管理所有列的左侧固定状态。 */
export function InterviewColumnMenu({
  columns,
  compactColumns,
  hidden,
  pinned,
  onChange,
  onTogglePinned,
}: {
  columns: RosterFieldColumn[];
  compactColumns: RosterColumn[];
  hidden: FieldColumnKey[];
  pinned: RosterColumnKey[];
  onChange: (next: FieldColumnKey[]) => void;
  onTogglePinned: (key: RosterColumnKey) => void;
}) {
  const hiddenSet = new Set(hidden);
  const pinnedSet = new Set(pinned);
  const groupIndex = new Map<string, number>(
    ROSTER_GROUP_ORDER.map((group, index) => [group, index]),
  );
  const groups = Array.from(new Set(columns.map((column) => column.group))).sort(
    (left, right) =>
      (groupIndex.get(left) ?? ROSTER_GROUP_ORDER.length) -
      (groupIndex.get(right) ?? ROSTER_GROUP_ORDER.length),
  );
  const visibleCount = columns.length - columns.filter((column) => hiddenSet.has(column.key)).length;

  function toggle(key: FieldColumnKey, checked: boolean) {
    onChange(checked ? hidden.filter((item) => item !== key) : [...hidden, key]);
  }

  function pinItem(columnKey: RosterColumnKey, label: string) {
    const active = pinnedSet.has(columnKey);
    return (
      <Menu.Item
        className="column-pin-button"
        data-active={active}
        aria-label={(active ? '取消固定 ' : '固定到左侧 ') + label}
        title={active ? '取消左侧固定' : '固定到左侧'}
        onSelect={(event) => {
          event.preventDefault();
          onTogglePinned(columnKey);
        }}
      >
        <Pin size={12} strokeWidth={2.1} fill={active ? 'currentColor' : 'none'} />
      </Menu.Item>
    );
  }

  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <Button variant="outline" size="sm">
          <Columns3 size={14} />
          列设置
        </Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="column-menu" align="end" sideOffset={6} collisionPadding={10}>
          <div className="column-menu-head" style={{ alignItems: 'center' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, lineHeight: 1 }}>
              <strong style={{ lineHeight: '20px' }}>列设置</strong>
              <span
                className="operation-info-tip"
                tabIndex={0}
                aria-label="列设置说明"
                style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', lineHeight: 1, color: '#8a97ab', cursor: 'pointer', transform: 'translateY(-1px)' }}
              >
                <CircleAlert size={14} strokeWidth={2} style={{ display: 'block' }} />
                <span
                  className="operation-info-tip-bubble"
                  role="tooltip"
                  style={{ top: 'calc(100% + 8px)', bottom: 'auto', left: -8, width: 210 }}
                >
                  勾选显示附加列，点击图钉可固定在左侧。
                </span>
              </span>
            </div>
            <span style={{ fontSize: 12, color: '#8a97ab', lineHeight: '20px' }}>
              已选 {visibleCount} / {columns.length}
            </span>
          </div>
          <div className="column-menu-body">
            <section className="column-menu-group">
              <div className="column-menu-group-title">核心信息列</div>
              <div className="column-menu-pin-grid">
                {compactColumns.map((column) => (
                  <div className="column-menu-pin-row" key={column.key}>
                    <span className="column-menu-pin-label">{column.label}</span>
                    {pinItem(column.key, column.label)}
                  </div>
                ))}
              </div>
            </section>
            {groups.map((group) => (
              <section className="column-menu-group" key={group}>
                <div className="column-menu-group-title">
                  {group}
                  <span>{columns.filter((column) => column.group === group).length}</span>
                </div>
                <div className="column-menu-grid">
                  {columns
                    .filter((column) => column.group === group)
                    .map((column) => (
                      <div className="column-menu-field" key={column.key}>
                        <Menu.CheckboxItem
                          className="column-menu-item"
                          checked={!hiddenSet.has(column.key)}
                          onSelect={(event) => event.preventDefault()}
                          onCheckedChange={(checked) => toggle(column.key, checked === true)}
                        >
                          <span className="column-menu-check">
                            <Menu.ItemIndicator>
                              <Check size={12} strokeWidth={2.6} />
                            </Menu.ItemIndicator>
                          </span>
                          <span className="column-menu-label">{column.label}</span>
                        </Menu.CheckboxItem>
                        {pinItem(column.key, column.label)}
                      </div>
                    ))}
                </div>
              </section>
            ))}
          </div>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
