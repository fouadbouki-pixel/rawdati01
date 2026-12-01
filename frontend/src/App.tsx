import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';

type AccountType = 'PARENT' | 'INSTITUTION' | 'EMPLOYEE';
type UserInfo = { id: string; username: string; accountType: AccountType | 'PLATFORM_ADMIN'; status: string };
type Kindergarten = { id: string; name: string; slug: string; wilaya: string; municipality: string; description?: string | null; logoUrl?: string | null; address?: string; phone?: string; workHours?: string | null; services?: string | null };
type FormField = { key: string; label: string; placeholder?: string; required?: boolean; type?: string };

const API = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api');

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || 'تعذر إتمام العملية.');
  return payload as T;
}

function Brand({ compact = false }: { compact?: boolean }) {
  return <Link className={`brand ${compact ? 'brand-compact' : ''}`} to="/" aria-label="روضتي - الصفحة الرئيسية">
    <span className="brand-mark"><span className="brand-leaf">ر</span><i /></span>
    <span className="brand-copy"><strong>روضتي</strong><small>معًا لنمو أجمل</small></span>
  </Link>;
}

function Header() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname]);
  return <header className="site-header">
    <div className="container nav-wrap">
      <Brand />
      <button className="mobile-menu" onClick={() => setMenuOpen(v => !v)} aria-label="فتح القائمة">☰</button>
      <nav className={menuOpen ? 'main-nav open' : 'main-nav'}>
        <NavLink to="/" end>الرئيسية</NavLink>
        <a href="/#features">مميزات المنصة</a>
        <a href="/#directory">دليل الروضات</a>
        <a href="/#how">كيف تعمل؟</a>
      </nav>
      <div className="nav-actions">
        <Link className="login-link" to="/login">تسجيل الدخول</Link>
        <Link className="btn btn-primary btn-small" to="/register">إنشاء حساب <span>←</span></Link>
      </div>
    </div>
  </header>;
}

function Footer() {
  return <footer className="site-footer">
    <div className="container footer-top">
      <div className="footer-brand"><Brand /><p>منصة تجمع الروضة والولي والموظف في مساحة واحدة، لتكون متابعة الطفل أسهل وإدارة المؤسسة أكثر تنظيمًا.</p></div>
      <div><h4>روابط سريعة</h4><a href="/#features">مميزات المنصة</a><a href="/#directory">دليل الروضات</a><Link to="/register">إنشاء حساب</Link></div>
      <div><h4>الحسابات</h4><Link to="/login">تسجيل الدخول</Link><Link to="/register?type=PARENT">حساب ولي</Link><Link to="/register?type=INSTITUTION">تسجيل روضة</Link></div>
      <div><h4>الدعم</h4><span>قنوات الدعم والتواصل</span><span>الجزائر</span><span>خدمة رقمية لإدارة الروضات</span></div>
    </div>
    <div className="container footer-bottom"><span>© {new Date().getFullYear()} روضتي. جميع الحقوق محفوظة.</span><span>صُممت بعناية لأجل طفولة أفضل</span></div>
  </footer>;
}

function Layout({ children }: { children: React.ReactNode }) {
  return <><Header />{children}<Footer /></>;
}

const featureItems = [
  { icon: '🧒', title: 'ملف متكامل لكل طفل', text: 'بيانات الطفل ووثائقه وملاحظاته وتطوره في ملف منظم يسهل الرجوع إليه.' },
  { icon: '🕘', title: 'الحضور والغياب', text: 'تسجيل الدخول والخروج ومتابعة الغياب مع تقارير يومية وأسبوعية وشهرية.' },
  { icon: '💳', title: 'إدارة مالية واضحة', text: 'الرسوم والأقساط والمدفوعات والديون والفواتير والوصولات في مكان واحد.' },
  { icon: '👩‍🏫', title: 'الموظفون والصلاحيات', text: 'وزّع المهام والصلاحيات حسب وظيفة كل موظف داخل الروضة.' },
  { icon: '💬', title: 'تواصل أقرب مع الولي', text: 'رسائل نصية وإشعارات لمشاركة المستجدات المهمة مع الأولياء.' },
  { icon: '📊', title: 'تقارير تساعدك', text: 'ملخصات إدارية وإحصائيات تساعد على فهم سير العمل واتخاذ القرار.' },
];

function HomePage() {
  const [search, setSearch] = useState('');
  const [wilaya, setWilaya] = useState('');
  const [kindergartens, setKindergartens] = useState<Kindergarten[]>([]);
  const [directoryState, setDirectoryState] = useState<'loading' | 'ready' | 'empty' | 'offline'>('loading');
  const navigate = useNavigate();

  async function loadKindergartens(query = search, region = wilaya) {
    setDirectoryState('loading');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (region) params.set('wilaya', region);
      const result = await apiRequest<{ kindergartens: Kindergarten[] }>(`/public/kindergartens?${params.toString()}`);
      setKindergartens(result.kindergartens);
      setDirectoryState(result.kindergartens.length ? 'ready' : 'empty');
    } catch {
      setKindergartens([]);
      setDirectoryState('offline');
    }
  }

  useEffect(() => { void loadKindergartens('', ''); }, []);

  return <Layout>
    <main>
      <section className="hero-section">
        <div className="hero-orb orb-one" /><div className="hero-orb orb-two" />
        <div className="container hero-grid">
          <div className="hero-content">
            <div className="eyebrow"><span className="eyebrow-dot" /> منصة واحدة… ورعاية أقرب</div>
            <h1>كل تفاصيل الروضة<br /><em>في مكان واحد.</em></h1>
            <p className="hero-lead">«روضتي» تساعد المؤسسات على تنظيم أعمالها اليومية، وتمنح الأولياء طريقة أسهل لمتابعة أطفالهم والتواصل مع الروضة.</p>
            <div className="hero-actions">
              <Link to="/register" className="btn btn-light">أنشئ حسابك الآن <span>←</span></Link>
              <a href="#features" className="btn btn-outline-light">اكتشف المميزات <span>⌄</span></a>
            </div>
            <div className="hero-trust"><div className="trust-avatars"><span>و</span><span>م</span><span>أ</span></div><p><strong>إدارة أسهل وتواصل أوضح</strong><small>لأصحاب الروضات والأولياء والموظفين</small></p></div>
          </div>
          <div className="hero-visual" aria-label="واجهة توضيحية لمنصة روضتي">
            <div className="visual-glow" />
            <div className="dashboard-window">
              <div className="window-top"><div className="window-brand"><span className="mini-mark">ر</span><b>لوحة الروضة</b></div><div className="window-dots"><i /><i /><i /></div></div>
              <div className="window-body">
                <div className="window-welcome"><div><small>مرحبًا بك 👋</small><b>إدارة يومك تبدأ من هنا</b></div><span className="welcome-icon">☀️</span></div>
                <div className="stat-row"><div className="mini-stat"><span>الأطفال</span><b>إدارة منظمة</b><i>👧</i></div><div className="mini-stat"><span>الحضور</span><b>متابعة يومية</b><i>✓</i></div></div>
                <div className="window-list-title"><b>أقسام العمل</b><small>مساحة واحدة</small></div>
                <div className="window-list"><span className="list-icon mint">♧</span><div><b>ملفات الأطفال</b><small>البيانات والوثائق</small></div><span className="list-arrow">←</span></div>
                <div className="window-list"><span className="list-icon peach">◷</span><div><b>الحضور والغياب</b><small>الدخول والخروج</small></div><span className="list-arrow">←</span></div>
                <div className="window-list"><span className="list-icon lilac">▤</span><div><b>الرسوم والمدفوعات</b><small>حسابات واضحة</small></div><span className="list-arrow">←</span></div>
              </div>
            </div>
            <div className="floating-note note-top"><span>💚</span><div><b>متابعة مطمئنة</b><small>الأطفال في قلب الاهتمام</small></div></div>
            <div className="floating-note note-bottom"><span className="note-check">✓</span><div><b>كل شيء مرتب</b><small>من لوحة واحدة</small></div></div>
            <div className="visual-sparkle sparkle-a">✳</div><div className="visual-sparkle sparkle-b">✦</div>
          </div>
        </div>
        <div className="hero-bottom-wave"><svg viewBox="0 0 1440 90" preserveAspectRatio="none"><path d="M0,45 C260,105 470,10 720,48 C980,88 1190,12 1440,48 L1440,90 L0,90 Z" /></svg></div>
      </section>

      <section className="benefit-strip"><div className="container benefit-grid"><div><span>✦</span><b>إدارة أكثر تنظيمًا</b><small>رتّب أعمال الروضة اليومية</small></div><div><span>♡</span><b>تواصل أسهل</b><small>ابقَ قريبًا من الأولياء</small></div><div><span>◈</span><b>بيانات منظمة</b><small>معلوماتك في مساحة آمنة</small></div><div><span>⌁</span><b>من أي جهاز</b><small>كمبيوتر أو هاتف أو جهاز لوحي</small></div></div></section>

      <section className="section features-section" id="features">
        <div className="container"><div className="section-heading"><span className="section-kicker">ماذا تقدم روضتي؟</span><h2>كل ما تحتاجه الروضة،<br /><em>ببساطة ووضوح.</em></h2><p>أدوات مترابطة تساعد فريق العمل على التركيز في الأهم: رعاية الأطفال وتطوير تجربتهم.</p></div>
          <div className="feature-grid">{featureItems.map((item, index) => <article className="feature-card" key={item.title}><div className={`feature-icon icon-${index}`}>{item.icon}</div><h3>{item.title}</h3><p>{item.text}</p><span className="feature-number">0{index + 1}</span></article>)}</div>
        </div>
      </section>

      <section className="section roles-section" id="how"><div className="container roles-layout"><div className="roles-copy"><span className="section-kicker">مصممة للجميع</span><h2>كل مستخدم يجد<br /><em>مساحته المناسبة.</em></h2><p>تجربة مختلفة لكل فئة، مع صلاحيات واضحة تحافظ على خصوصية البيانات وتنظم طريقة العمل.</p><Link to="/register" className="text-link">أنشئ حسابك الآن <span>←</span></Link></div><div className="role-cards"><article className="role-card role-parent"><div className="role-emoji">👨‍👩‍👧</div><div><h3>ولي الطفل</h3><p>تابع أبناءك، واطلع على الحضور والتقارير والمدفوعات وتواصل مع الروضة.</p><Link to="/register?type=PARENT">إنشاء حساب ولي <span>←</span></Link></div></article><article className="role-card role-kindergarten"><div className="role-emoji">🏡</div><div><h3>المؤسسة / الروضة</h3><p>نظّم الأطفال والأقسام والموظفين والمالية من لوحة إدارة واحدة.</p><Link to="/register?type=INSTITUTION">سجّل مؤسستك <span>←</span></Link></div></article><article className="role-card role-employee"><div className="role-emoji">🧑‍🏫</div><div><h3>الموظف</h3><p>ادخل إلى مساحة عملك وفق المهام والصلاحيات الممنوحة لك.</p><Link to="/register?type=EMPLOYEE">إنشاء حساب موظف <span>←</span></Link></div></article></div></div></section>

      <section className="section directory-section" id="directory"><div className="container"><div className="directory-heading"><div><span className="section-kicker">دليل الروضات</span><h2>ابحث عن روضة <em>قريبة منك.</em></h2><p>تصفح المؤسسات التي اعتمدت صفحاتها العامة على منصة روضتي.</p></div><span className="directory-decoration">⌖</span></div>
        <form className="search-panel" onSubmit={(e) => { e.preventDefault(); void loadKindergartens(); }}><label className="search-input"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="اسم الروضة أو البلدية أو الولاية" /></label><label className="select-input"><span>الولاية</span><input value={wilaya} onChange={e => setWilaya(e.target.value)} placeholder="اكتب الولاية" /></label><button className="btn btn-primary" type="submit">ابحث الآن <span>←</span></button></form>
        {directoryState === 'loading' ? <div className="directory-message">جارٍ تحميل الروضات…</div> : null}
        {directoryState === 'offline' ? <div className="directory-message">دليل الروضات سيظهر هنا بعد تشغيل وربط الخادم.</div> : null}
        {directoryState === 'empty' ? <div className="directory-message">لا توجد روضات معتمدة تطابق بحثك حاليًا.</div> : null}
        {directoryState === 'ready' ? <div className="kindergarten-grid">{kindergartens.map(k => <article className="kindergarten-card" key={k.id}><div className="kindergarten-thumb"><span>🏡</span><small>{k.wilaya}</small></div><div className="kindergarten-info"><h3>{k.name}</h3><p>📍 {k.municipality}، {k.wilaya}</p><span>{k.description || 'صفحة المؤسسة على منصة روضتي.'}</span><Link to={`/kindergarten/${k.slug}`}>عرض صفحة الروضة <b>←</b></Link></div></article>)}</div> : null}
        <div className="directory-footnote">تظهر هنا المؤسسات التي وافقت الإدارة المركزية على نشر صفحاتها العامة.</div>
      </div></section>

      <section className="cta-section"><div className="container cta-card"><div><span className="section-kicker">ابدأ رحلتك مع روضتي</span><h2>خطوة صغيرة نحو<br />إدارة <em>أكثر راحة.</em></h2><p>أنشئ حسابك واكتشف مساحة عمل تجمع التنظيم والتواصل والمتابعة.</p></div><div className="cta-actions"><Link to="/register" className="btn btn-light">إنشاء حساب جديد <span>←</span></Link><Link to="/login" className="cta-login">لديك حساب بالفعل؟ تسجيل الدخول</Link></div><div className="cta-doodle">✿</div></div></section>
    </main>
  </Layout>;
}

function RegisterPage() {
  const navigate = useNavigate();
  const [type, setType] = useState<AccountType>('PARENT');
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const set = (key: string, value: string) => setForm(current => ({ ...current, [key]: value }));

  useEffect(() => {
    const queryType = new URLSearchParams(window.location.search).get('type');
    if (queryType === 'PARENT' || queryType === 'INSTITUTION' || queryType === 'EMPLOYEE') setType(queryType);
  }, []);

  const fields = useMemo<FormField[]>(() => {
    const base = [
      { key: 'username', label: 'اسم المستخدم', placeholder: 'اختر اسم مستخدم', required: true },
      { key: 'phone', label: 'رقم الهاتف', placeholder: '05 أو 06 أو 07…', required: true },
      { key: 'email', label: 'البريد الإلكتروني', placeholder: 'name@example.com', type: 'email' },
      { key: 'password', label: 'كلمة المرور', placeholder: '8 أحرف على الأقل', type: 'password', required: true },
    ];
    if (type === 'PARENT') return [
      { key: 'firstName', label: 'الاسم', placeholder: 'الاسم', required: true },
      { key: 'lastName', label: 'اللقب', placeholder: 'اللقب', required: true },
      ...base.slice(0, 3),
      { key: 'birthDate', label: 'تاريخ الميلاد', type: 'date' },
      { key: 'wilaya', label: 'الولاية', placeholder: 'الولاية', required: true },
      { key: 'municipality', label: 'البلدية', placeholder: 'البلدية', required: true },
      { key: 'address', label: 'العنوان', placeholder: 'العنوان بالتفصيل' },
      base[3],
      { key: 'confirmPassword', label: 'تأكيد كلمة المرور', placeholder: 'أعد كتابة كلمة المرور', type: 'password', required: true },
    ];
    if (type === 'INSTITUTION') return [
      { key: 'kindergartenName', label: 'اسم الروضة / المؤسسة', placeholder: 'اسم المؤسسة', required: true },
      { key: 'managerName', label: 'اسم المسؤول', placeholder: 'اسم ولقب المسؤول', required: true },
      ...base.slice(0, 3),
      { key: 'wilaya', label: 'الولاية', placeholder: 'الولاية', required: true },
      { key: 'municipality', label: 'البلدية', placeholder: 'البلدية', required: true },
      { key: 'address', label: 'العنوان', placeholder: 'العنوان بالتفصيل', required: true },
      { key: 'workHours', label: 'أوقات العمل', placeholder: 'مثال: من 07:30 إلى 17:00' },
      { key: 'services', label: 'الخدمات المقدمة', placeholder: 'اكتب الخدمات مفصولة بفواصل' },
      { key: 'description', label: 'نبذة عن الروضة', placeholder: 'تعريف مختصر بالمؤسسة', type: 'textarea' },
      base[3],
      { key: 'confirmPassword', label: 'تأكيد كلمة المرور', placeholder: 'أعد كتابة كلمة المرور', type: 'password', required: true },
    ];
    return [
      { key: 'firstName', label: 'الاسم', placeholder: 'الاسم', required: true },
      { key: 'lastName', label: 'اللقب', placeholder: 'اللقب', required: true },
      ...base,
      { key: 'profession', label: 'الوظيفة أو التخصص', placeholder: 'مثال: مربية أطفال' },
      { key: 'confirmPassword', label: 'تأكيد كلمة المرور', placeholder: 'أعد كتابة كلمة المرور', type: 'password', required: true },
    ];
  }, [type]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (form.password !== form.confirmPassword) return setMessage({ kind: 'error', text: 'كلمتا المرور غير متطابقتين.' });
    setBusy(true);
    try {
      const payload = { ...form };
      delete payload.confirmPassword;
      const endpoint = type === 'PARENT' ? '/auth/register/parent' : type === 'INSTITUTION' ? '/auth/register/institution' : '/auth/register/employee';
      const result = await apiRequest<{ message: string }>(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      setMessage({ kind: 'success', text: result.message });
      window.setTimeout(() => navigate('/dashboard'), 900);
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'تعذر إنشاء الحساب.' });
    } finally { setBusy(false); }
  }

  return <Layout><main className="auth-page"><div className="auth-shell"><div className="auth-intro"><span className="section-kicker">انضم إلى روضتي</span><h1>حسابك الجديد،<br /><em>بداية أسهل.</em></h1><p>اختر نوع حسابك لنجهز لك المساحة المناسبة.</p><div className="auth-illustration"><div className="auth-illustration-circle">🌱</div><span className="auth-leaf leaf-one">✿</span><span className="auth-leaf leaf-two">✦</span><div className="auth-illustration-note"><b>كل ما يهمك في مكان واحد</b><small>من التسجيل إلى المتابعة اليومية</small></div></div></div>
    <div className="auth-form-card"><div className="auth-form-heading"><h2>إنشاء حساب جديد</h2><p>اختر نوع الحساب ثم أدخل بياناتك.</p></div>
      <div className="account-type-grid"><button type="button" className={type === 'PARENT' ? 'type-option active' : 'type-option'} onClick={() => { setType('PARENT'); setForm({}); setMessage(null); }}><span>👨‍👩‍👧</span><b>ولي</b></button><button type="button" className={type === 'INSTITUTION' ? 'type-option active' : 'type-option'} onClick={() => { setType('INSTITUTION'); setForm({}); setMessage(null); }}><span>🏡</span><b>مؤسسة / روضة</b></button><button type="button" className={type === 'EMPLOYEE' ? 'type-option active' : 'type-option'} onClick={() => { setType('EMPLOYEE'); setForm({}); setMessage(null); }}><span>🧑‍🏫</span><b>موظف</b></button></div>
      {type === 'INSTITUTION' && <div className="notice notice-info">بعد إرسال الطلب، تراجعه الإدارة المركزية قبل اعتماد صفحة الروضة وتفعيل مساحة العمل.</div>}
      {type === 'EMPLOYEE' && <div className="notice notice-info">إنشاء الحساب لا يربطك بروضة تلقائيًا. ستحتاج إلى دعوة أو طلب انضمام معتمد.</div>}
      <form className="form-grid" onSubmit={submit}>
        {fields.map(field => <label className={field.type === 'textarea' || field.key === 'address' || field.key === 'description' ? 'field full' : 'field'} key={field.key}><span>{field.label}{field.required && <i>*</i>}</span>{field.type === 'textarea' ? <textarea required={field.required} value={form[field.key] || ''} onChange={e => set(field.key, e.target.value)} placeholder={field.placeholder} rows={3} /> : <input required={field.required} type={field.type || 'text'} value={form[field.key] || ''} onChange={e => set(field.key, e.target.value)} placeholder={field.placeholder} autoComplete="off" />}</label>)}
        <label className="terms-check full"><input type="checkbox" required /> <span>أقر بصحة البيانات التي أدخلتها.</span></label>
        {message && <div className={`notice full ${message.kind === 'success' ? 'notice-success' : 'notice-error'}`}>{message.text}</div>}
        <button className="btn btn-primary submit-btn full" disabled={busy}>{busy ? 'جارٍ إنشاء الحساب…' : 'إنشاء الحساب'} <span>←</span></button>
      </form>
      <p className="auth-switch">لديك حساب بالفعل؟ <Link to="/login">سجّل الدخول</Link></p>
    </div></div></main></Layout>;
}

function LoginPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const result = await apiRequest<{ user: { accountType: string } }>('/auth/login', {
        method: 'POST', body: JSON.stringify({ identifier, password }),
      });
      // لا يختار المستخدم نوع الحساب؛ الخادم يحدده من الحساب الموثّق.
      const supportedTypes = ['PARENT', 'INSTITUTION', 'EMPLOYEE', 'PLATFORM_ADMIN'];
      if (!result.user || !supportedTypes.includes(result.user.accountType)) {
        throw new Error('نوع الحساب غير معروف. يرجى التواصل مع الدعم.');
      }
      navigate('/dashboard', { replace: true });
    }
    catch (e) { setError(e instanceof Error ? e.message : 'تعذر تسجيل الدخول.'); }
    finally { setBusy(false); }
  }
  return <Layout><main className="auth-page login-page"><div className="login-card"><div className="login-side"><Brand /><div><span className="section-kicker">مرحبًا بعودتك</span><h1>سعداء<br />برؤيتك <em>مجددًا.</em></h1><p>ادخل إلى مساحتك وتابع ما يهمك على منصة روضتي.</p></div><div className="login-side-art">🌼</div></div><div className="login-form-wrap"><div className="auth-form-heading"><h2>تسجيل الدخول</h2><p>أدخل بياناتك، وسنحدد مساحة حسابك تلقائيًا بعد التحقق منها.</p></div><form className="login-form" onSubmit={submit}><label className="field"><span>اسم المستخدم أو البريد أو الهاتف</span><input required value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder="أدخل بيانات الدخول" autoComplete="username" /></label><label className="field"><span>كلمة المرور</span><input required type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="أدخل كلمة المرور" autoComplete="current-password" /></label>{error && <div className="notice notice-error">{error}</div>}<button className="btn btn-primary submit-btn" disabled={busy}>{busy ? 'جارٍ التحقق…' : 'تسجيل الدخول'} <span>←</span></button></form><p className="auth-switch">ليس لديك حساب؟ <Link to="/register">أنشئ حسابًا جديدًا</Link></p></div></div></main></Layout>;
}

function AdminCredentialsSettings({ username, onUpdated }: { username: string; onUpdated: (username: string) => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(username);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    if (newPassword !== confirmPassword) return setNotice({ kind: 'error', text: 'كلمة المرور الجديدة وتأكيدها غير متطابقين.' });
    setBusy(true);
    try {
      const result = await apiRequest<{ message: string; user: { username: string } }>('/auth/admin/change-credentials', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newUsername, newPassword }),
      });
      onUpdated(result.user.username);
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setNotice({ kind: 'success', text: result.message });
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'تعذر تحديث بيانات الدخول.' });
    } finally { setBusy(false); }
  }

  return <section className="dashboard-section admin-security-section">
    <div className="dashboard-section-head"><div><h2>بيانات دخول الإدارة المركزية</h2><p>يمكنك تغيير اسم المستخدم وكلمة المرور في أي وقت. يلزم إدخال كلمة المرور الحالية لتأكيد التغيير.</p></div></div>
    <form className="admin-credentials-form" onSubmit={submit}>
      <label className="field"><span>اسم المستخدم الجديد</span><input required minLength={3} maxLength={40} value={newUsername} onChange={e => setNewUsername(e.target.value)} autoComplete="username" /></label>
      <label className="field"><span>كلمة المرور الحالية</span><input required type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} autoComplete="current-password" /></label>
      <label className="field"><span>كلمة المرور الجديدة</span><input required type="password" minLength={8} maxLength={72} value={newPassword} onChange={e => setNewPassword(e.target.value)} autoComplete="new-password" placeholder="8 أحرف على الأقل" /></label>
      <label className="field"><span>تأكيد كلمة المرور الجديدة</span><input required type="password" minLength={8} maxLength={72} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} autoComplete="new-password" /></label>
      {notice && <div className={`notice notice-${notice.kind} full`}>{notice.text}</div>}
      <button className="btn btn-primary admin-save-btn" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ بيانات الدخول'}</button>
    </form>
    <div className="notice notice-info admin-security-tip">نصيحة أمنية: لا تشارك كلمة المرور، واختر كلمة مرور قوية وفريدة، ولا تحفظها في ملف أو رسالة غير آمنة.</div>
  </section>;
}

function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => { apiRequest<{ user: any }>('/auth/me').then(r => setData(r.user)).catch(e => setError(e.message || 'يرجى تسجيل الدخول.')).finally(() => setLoading(false)); }, []);
  async function logout() { await apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined); navigate('/'); }
  if (loading) return <Layout><main className="dashboard-page"><div className="loading-card">جارٍ تحميل مساحة حسابك…</div></main></Layout>;
  if (!data) return <Layout><main className="dashboard-page"><div className="empty-state"><span>🔐</span><h2>هذه المساحة تتطلب تسجيل الدخول</h2><p>{error}</p><Link className="btn btn-primary" to="/login">تسجيل الدخول</Link></div></main></Layout>;
  const isPlatformAdmin = data.accountType === 'PLATFORM_ADMIN';
  const kind = data.accountType === 'PARENT' ? 'ولي' : data.accountType === 'INSTITUTION' ? 'مؤسسة / روضة' : data.accountType === 'EMPLOYEE' ? 'موظف' : 'مالك الإدارة المركزية';
  return <Layout><main className="dashboard-page"><div className="container dashboard-container"><div className="dashboard-top"><div><span className="section-kicker">{isPlatformAdmin ? 'الإدارة المركزية' : 'مساحة حسابك'}</span><h1>{isPlatformAdmin ? <>لوحة <em>الإدارة المركزية</em></> : <>مرحبًا، <em>{data.parentProfile?.firstName || data.employeeProfile?.firstName || data.username}</em></>}</h1><p>{isPlatformAdmin ? 'إدارة حساب مالك المنصة وإعدادات الدخول.' : 'هذه بداية مساحة العمل الخاصة بك على منصة روضتي.'}</p></div><button className="btn btn-quiet" onClick={logout}>تسجيل الخروج</button></div>
    <div className="account-summary"><div className="profile-avatar">{(data.parentProfile?.firstName || data.employeeProfile?.firstName || data.username).slice(0, 1)}</div><div><b>{data.parentProfile ? `${data.parentProfile.firstName} ${data.parentProfile.lastName}` : data.employeeProfile ? `${data.employeeProfile.firstName} ${data.employeeProfile.lastName}` : data.username}</b><small>{kind} · @{data.username}</small></div><span className={data.status === 'ACTIVE' ? 'status-pill status-active' : 'status-pill status-pending'}>{data.status === 'ACTIVE' ? 'الحساب فعال' : data.status === 'PENDING' ? 'بانتظار الاعتماد' : 'حالة الحساب: ' + data.status}</span></div>
    {data.accountType === 'INSTITUTION' && <div className="notice notice-info dashboard-notice">طلب تسجيل مؤسستك قيد مراجعة الإدارة المركزية. ستظهر خصائص إدارة الروضة بعد اعتماد الطلب.</div>}
    {data.accountType === 'EMPLOYEE' && data.memberships?.length === 0 && <div className="notice notice-info dashboard-notice">لا توجد روضة مرتبطة بحسابك حتى الآن. اطلب من مدير الروضة دعوتك أو اعتماد طلب انضمامك.</div>}
    {isPlatformAdmin ? <AdminCredentialsSettings username={data.username} onUpdated={(username) => setData((current: any) => ({ ...current, username }))} /> : <section className="dashboard-section"><div className="dashboard-section-head"><div><h2>{data.accountType === 'PARENT' ? 'ملف الولي' : data.accountType === 'INSTITUTION' ? 'ملف المؤسسة' : 'مساحات العمل'}</h2><p>المعلومات المرتبطة بحسابك.</p></div></div>
      {data.accountType === 'INSTITUTION' ? <div className="workspace-grid">{(data.memberships || []).map((m: any) => <article className="workspace-card" key={m.id}><span className="workspace-icon">🏡</span><h3>{m.kindergarten.name}</h3><p>حالة المؤسسة: {m.kindergarten.status === 'PENDING_REVIEW' ? 'قيد مراجعة الإدارة' : m.kindergarten.status}</p></article>)}</div> : data.accountType === 'EMPLOYEE' ? <div className="workspace-grid">{(data.memberships || []).map((m: any) => <article className="workspace-card" key={m.id}><span className="workspace-icon">🏡</span><h3>{m.kindergarten.name}</h3><p>الدور: {m.role}</p></article>)}</div> : <div className="profile-info-grid"><div><small>اسم المستخدم</small><b>{data.username}</b></div><div><small>رقم الهاتف</small><b>{data.phone || 'غير مسجل'}</b></div><div><small>البريد الإلكتروني</small><b>{data.email || 'غير مسجل'}</b></div><div><small>الولاية</small><b>{data.parentProfile?.wilaya || '—'}</b></div></div>}
    </section>}
    {!isPlatformAdmin && <div className="coming-soon-note">سيتم إضافة بقية وحدات الحساب تدريجيًا بعد استكمال كل مرحلة واختبارها.</div>}</div></main></Layout>;
}

function KindergartenPage() {
  const { slug } = useParams();
  const [kindergarten, setKindergarten] = useState<Kindergarten | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { apiRequest<{ kindergarten: Kindergarten }>(`/public/kindergartens/${slug}`).then(r => setKindergarten(r.kindergarten)).catch(e => setError(e.message)); }, [slug]);
  return <Layout><main className="profile-public-page"><div className="container">{kindergarten ? <article className="public-kindergarten"><div className="public-kindergarten-cover"><span>🏡</span></div><div className="public-kindergarten-content"><span className="section-kicker">صفحة مؤسسة على روضتي</span><h1>{kindergarten.name}</h1><p className="public-location">📍 {kindergarten.address}، {kindergarten.municipality}، {kindergarten.wilaya}</p><p>{kindergarten.description || 'لم تضف المؤسسة وصفًا بعد.'}</p><div className="public-details"><div><small>الهاتف</small><b>{kindergarten.phone || 'غير متاح'}</b></div><div><small>أوقات العمل</small><b>{kindergarten.workHours || 'غير محددة'}</b></div><div><small>الخدمات</small><b>{kindergarten.services || 'يرجى التواصل مع المؤسسة'}</b></div></div></div></article> : <div className="directory-message">{error || 'جارٍ تحميل الصفحة…'}</div>}</div></main></Layout>;
}

function NotFound() { return <Layout><main className="dashboard-page"><div className="empty-state"><span>🌱</span><h2>الصفحة غير موجودة</h2><p>قد يكون الرابط غير صحيح أو أن الصفحة لم تعد متاحة.</p><Link to="/" className="btn btn-primary">العودة للرئيسية</Link></div></main></Layout>; }

export default function App() {
  return <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/kindergarten/:slug" element={<KindergartenPage />} />
    <Route path="*" element={<NotFound />} />
  </Routes>;
}
