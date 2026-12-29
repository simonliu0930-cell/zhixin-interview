import { load, save } from '../sandbox/store';
import { Button } from '../components/ui/button';
import { showToast } from '../components/Toast';
import { Bot, FileText, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '../components/PageHeader';

const settingItems = [
  { key: 'prompt', label: 'AI 提示词配置', icon: Bot },
  { key: 'rules', label: '访谈规则配置', icon: SlidersHorizontal },
  { key: 'templates', label: '访谈模板配置', icon: FileText },
  { key: 'compliance', label: '合规与权限说明', icon: ShieldCheck },
];

/** 渲染管理员设置页。 */
export function SettingsPage() {
  const [active, setActive] = useState('prompt');

  return (
    <>
      <PageHeader title="管理员设置" />
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-body">
            <div className="settings-list">
              {settingItems.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  className={`settings-item${active === key ? ' active' : ''}`}
                  onClick={() => setActive(key)}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>{settingItems.find((item) => item.key === active)?.label}</h3>
            </div>
          </div>
          <div className="panel-body">
            <form
              key={active}
              className="local-form"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                save(
                  active === 'rules' ? 'required' : active === 'templates' ? 'template' : 'prompt',
                  active === 'rules' ? data.has('value') : data.get('value'),
                );
                showToast('已保存本地设置');
              }}
            >
              {active === 'prompt' && (
                <label>
                  访谈辅助提示词
                  <textarea
                    rows={4}
                    name="value"
                    required
                    defaultValue={load('prompt', '从学生视角提出开放式问题')}
                  />
                </label>
              )}
              {active === 'rules' && (
                <label className="!flex">
                  <input
                    className="!w-auto"
                    type="checkbox"
                    name="value"
                    defaultChecked={load('required', false)}
                  />
                  保存访谈记录时必须填写访谈分析
                </label>
              )}
              {active === 'templates' && (
                <label>
                  访谈记录模板
                  <textarea
                    name="value"
                    rows={6}
                    required
                    defaultValue={load('template', '本次讨论：\n学生的想法：\n约定事项：')}
                  />
                </label>
              )}
              {active === 'compliance' ? (
                <aside>
                  本原型仅使用虚构资料。所有输入以明文存储在当前浏览器，隐私开关仅模拟展示效果。请勿输入真实信息。辅助内容由本地规则生成，仅供体验。
                </aside>
              ) : (
                <Button>保存设置</Button>
              )}
            </form>
          </div>
        </section>
      </div>
    </>
  );
}
