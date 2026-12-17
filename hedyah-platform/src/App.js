import React, { useEffect, useState } from 'react';
import {
  ArrowLeft, ArrowUpLeft, BookOpen, Check, ChevronDown, CircleHelp,
  Droplets, Heart, Landmark, Leaf, LogIn, LogOut, Menu, ShieldCheck, Sparkles, Users, X,
} from 'lucide-react';
import './App.css';

const API_BASE_URL = (process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000')).replace(/\/$/, '');

const demoInitiatives = [
  {
    _id: 'demo-mosque', title: 'تهيئة المساجد للمصلين',
    description: 'مساهمة في تهيئة مرافق المساجد لتكون أكثر راحة وملاءمة للمصلين.',
    targetAmount: 120000, currentAmount: 78600, iconType: 'mosque', category: 'تهيئة المساجد',
  },
  {
    _id: 'demo-water', title: 'سقيا ضيوف بيوت الله',
    description: 'توفير مياه الشرب الباردة للمصلين في المساجد ومرافقها.',
    targetAmount: 80000, currentAmount: 52400, iconType: 'water', category: 'سقيا الماء',
  },
  {
    _id: 'demo-learning', title: 'مكتبة المسجد المعرفية',
    description: 'إثراء مكتبات المساجد بمصادر نافعة تعزز المعرفة والوعي.',
    targetAmount: 65000, currentAmount: 22100, iconType: 'book', category: 'المعرفة',
  },
];

const formatMoney = (amount) => new Intl.NumberFormat('ar-SA').format(Math.max(0, Number(amount) || 0));

function InitiativeIcon({ type }) {
  const icons = {
    mosque: <Landmark size={23} strokeWidth={1.7} />,
    water: <Droplets size={23} strokeWidth={1.7} />,
    book: <BookOpen size={23} strokeWidth={1.7} />,
    heart: <Heart size={23} strokeWidth={1.7} />,
    nature: <Leaf size={23} strokeWidth={1.7} />,
  };
  return icons[type] || <Heart size={23} strokeWidth={1.7} />;
}

function App() {
  const [initiatives, setInitiatives] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [activeInitiative, setActiveInitiative] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('hedyahToken'));
  const [currentUser, setCurrentUser] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [resetToken, setResetToken] = useState('');
  const [authForm, setAuthForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [authMessage, setAuthMessage] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    const resetMatch = window.location.pathname.match(/^\/reset-password\/([^/]+)\/?$/);
    if (resetMatch) {
      setResetToken(decodeURIComponent(resetMatch[1]));
      setAuthMode('reset');
      setAccountOpen(true);
    }
  }, []);
  const [donationAmount, setDonationAmount] = useState('50');
  const [donationMessage, setDonationMessage] = useState('');
  const [donationBusy, setDonationBusy] = useState(false);
  const [paymentIntent, setPaymentIntent] = useState(null);
  const [paymentReturnMessage, setPaymentReturnMessage] = useState('');
  const [adminEditing, setAdminEditing] = useState(null);
  const [adminForm, setAdminForm] = useState({ title: '', description: '', targetAmount: '', iconType: 'mosque', isActive: true });
  const [adminMessage, setAdminMessage] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminInitiatives, setAdminInitiatives] = useState([]);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [passwordMessage, setPasswordMessage] = useState('');

  useEffect(() => {
    if (!accountOpen || currentUser?.role !== 'Admin') return;
    fetch(`${API_BASE_URL}/api/initiative/allInitiative`)
      .then((response) => response.json())
      .then((data) => setAdminInitiatives(Array.isArray(data) ? data : []))
      .catch(() => setAdminInitiatives([]));
  }, [accountOpen, currentUser]);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    fetch(`${API_BASE_URL}/api/initiative/allInitiative`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('تعذر الوصول إلى المبادرات');
        return response.json();
      })
      .then((data) => {
        if (!isMounted) return;
        clearTimeout(timeout);
        setInitiatives(Array.isArray(data) ? data.filter((item) => item.isActive !== false) : []);
        setLoadState(Array.isArray(data) && data.some((item) => item.isActive !== false) ? 'ready' : 'empty');
      })
      .catch((error) => {
        clearTimeout(timeout);
        console.error('تعذر تحميل المبادرات:', error);
        if (isMounted) setLoadState('unavailable');
      });
    return () => { isMounted = false; clearTimeout(timeout); controller.abort(); };
  }, []);

  useEffect(() => {
    if (!authToken) {
      setCurrentUser(null);
      return;
    }
    fetch(`${API_BASE_URL}/api/auth/profile`, { headers: { Authorization: authToken } })
      .then((response) => {
        if (!response.ok) throw new Error('انتهت صلاحية الجلسة');
        return response.json();
      })
      .then(setCurrentUser)
      .catch(() => {
        localStorage.removeItem('hedyahToken');
        setAuthToken(null);
        setCurrentUser(null);
      });
  }, [authToken]);

  useEffect(() => {
    if (!paymentIntent) return;
    if (!window.Moyasar) {
      setDonationMessage('تعذر تحميل نموذج Moyasar. حدّث الصفحة وحاول مجددًا.');
      return;
    }
    const form = document.querySelector('.mysr-form');
    if (!form) return;
    form.replaceChildren();
    window.Moyasar.init({
      element: '.mysr-form',
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      description: activeInitiative?.title || 'مساهمة في مبادرة هداية',
      publishable_api_key: paymentIntent.publishableKey,
      callback_url: paymentIntent.callbackUrl,
      methods: ['creditcard'],
      supported_networks: ['mada', 'visa', 'mastercard', 'amex', 'unionpay'],
      use_payment_intent: true,
      payment_intent: { id: paymentIntent.id, client_secret: paymentIntent.clientSecret },
    });
  }, [paymentIntent, activeInitiative]);

  useEffect(() => {
    const paymentId = new URLSearchParams(window.location.search).get('id');
    if (window.location.pathname !== '/payment-return' || !paymentId) return;
    if (!authToken) {
      setPaymentReturnMessage('سجّل الدخول بنفس الحساب للتحقق من حالة الدفع.');
      return;
    }
    fetch(`${API_BASE_URL}/api/donation/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authToken },
      body: JSON.stringify({ paymentId }),
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'تعذر التحقق من الدفع.');
        setPaymentReturnMessage(data.message || 'تم تحديث حالة المساهمة.');
        const [profileResponse, initiativesResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/auth/profile`, { headers: { Authorization: authToken } }),
          fetch(`${API_BASE_URL}/api/initiative/allInitiative`),
        ]);
        if (profileResponse.ok) setCurrentUser(await profileResponse.json());
        if (initiativesResponse.ok) {
          const dataInitiatives = await initiativesResponse.json();
          const active = dataInitiatives.filter((item) => item.isActive !== false);
          setInitiatives(active);
          setLoadState(active.length ? 'ready' : 'empty');
        }
      })
      .catch((error) => setPaymentReturnMessage(error.message))
      .finally(() => window.history.replaceState({}, '', '/'));
  }, [authToken]);

  async function submitAuth(event) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthMessage('');
    try {
      const endpoint = authMode === 'signup' ? '/api/auth/signup' : authMode === 'admin' ? '/api/auth/login/admin' : '/api/auth/login';
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authMode === 'signup'
          ? authForm
          : { email: authForm.email, password: authForm.password }),
      });
      const responseText = await response.text();
      let data = {};
      try { data = responseText ? JSON.parse(responseText) : {}; }
      catch { data = { message: responseText }; }
      if (!response.ok) throw new Error(data.message || (typeof data === 'string' ? data : '') || 'تعذر إكمال الطلب. تحقق من البيانات وحاول مرة أخرى.');
      if (!data.token) {
        setAuthMessage(data.message || 'تم إنشاء الحساب. تحقق من بريدك الإلكتروني لإكمال التسجيل.');
        return;
      }
      localStorage.setItem('hedyahToken', data.token);
      setAuthToken(data.token);
      setCurrentUser(data.user);
      setAuthMessage('');
      setAccountOpen(false);
      setAuthForm({ firstName: '', lastName: '', email: '', password: '' });
    } catch (error) {
      setAuthMessage(typeof error.message === 'string' ? error.message : 'تعذر إكمال الطلب.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function submitPasswordRecovery(event) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthMessage('');
    try {
      const isReset = authMode === 'reset';
      const endpoint = isReset
        ? `/api/auth/reset-password/${encodeURIComponent(resetToken)}`
        : '/api/auth/forgot-password';
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isReset ? { password: authForm.password } : { email: authForm.email }),
      });
      const responseText = await response.text();
      let data = {};
      try { data = responseText ? JSON.parse(responseText) : {}; }
      catch { data = { message: responseText }; }
      if (!response.ok) throw new Error(data.message || 'تعذر تنفيذ الطلب. تحقق من البيانات وحاول مجددًا.');
      setAuthMessage(isReset
        ? 'تم تغيير كلمة المرور. يمكنك الآن تسجيل الدخول.'
        : 'إذا كان البريد مسجلًا، سيصلك رابط استعادة كلمة المرور.');
      if (isReset) {
        setAuthMode('login');
        setResetToken('');
        setAuthForm({ firstName: '', lastName: '', email: '', password: '' });
        window.history.replaceState({}, '', '/');
      }
    } catch (error) {
      setAuthMessage(typeof error.message === 'string' ? error.message : 'تعذر تنفيذ الطلب.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function saveInitiative(event) {
    event.preventDefault();
    setAdminBusy(true);
    setAdminMessage('');
    try {
      const payload = { ...adminForm, targetAmount: Number(adminForm.targetAmount) };
      const response = await fetch(`${API_BASE_URL}/api/initiative${adminEditing ? `/${adminEditing}` : ''}`, {
        method: adminEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: authToken },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(async () => ({ message: await response.text().catch(() => '') }));
      if (!response.ok) throw new Error(result.message || result || 'تعذر حفظ المبادرة.');
      const responseList = await fetch(`${API_BASE_URL}/api/initiative/allInitiative`);
      const allInitiatives = await responseList.json();
      const active = allInitiatives.filter((item) => item.isActive !== false);
      setInitiatives(active);
      setAdminInitiatives(allInitiatives);
      setLoadState(active.length ? 'ready' : 'empty');
      setAdminMessage(adminEditing ? 'تم تحديث المبادرة بنجاح.' : 'تمت إضافة المبادرة بنجاح.');
      setAdminEditing(null);
      setAdminForm({ title: '', description: '', targetAmount: '', iconType: 'mosque', isActive: true });
    } catch (error) {
      setAdminMessage(typeof error.message === 'string' ? error.message : 'تعذر حفظ المبادرة.');
    } finally { setAdminBusy(false); }
  }

  async function deleteInitiative(id) {
    if (!window.confirm('هل أنت متأكد من حذف هذه المبادرة؟ لا يمكن التراجع عن الحذف.')) return;
    setAdminBusy(true);
    setAdminMessage('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/initiative/${id}`, {
        method: 'DELETE',
        headers: { Authorization: authToken },
      });
      if (!response.ok) {
        const message = await response.text().catch(() => '');
        throw new Error(message || 'تعذر حذف المبادرة.');
      }
      const all = await (await fetch(`${API_BASE_URL}/api/initiative/allInitiative`)).json();
      setAdminInitiatives(all);
      const active = all.filter((item) => item.isActive !== false);
      setInitiatives(active);
      setLoadState(active.length ? 'ready' : 'empty');
      setAdminMessage('تم حذف المبادرة.');
      if (adminEditing === id) {
        setAdminEditing(null);
        setAdminForm({ title: '', description: '', targetAmount: '', iconType: 'mosque', isActive: true });
      }
    } catch (error) {
      setAdminMessage(error.message || 'تعذر حذف المبادرة.');
    } finally {
      setAdminBusy(false);
    }
  }

  function editInitiative(item) {
    setAdminEditing(item._id);
    setAdminForm({ title: item.title || '', description: item.description || '', targetAmount: String(item.targetAmount || ''), iconType: item.iconType || 'mosque', isActive: item.isActive !== false });
    setAdminMessage('');
  }

  async function submitDonation(event) {
    event.preventDefault();
    if (!activeInitiative || !authToken) return;
    setDonationBusy(true);
    setDonationMessage('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/donation/intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: authToken },
        body: JSON.stringify({ initiativeId: activeInitiative._id, amount: Number(donationAmount) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data === 'string' ? data : data.message || 'تعذر بدء الدفع.');
      setDonationMessage('أدخل بيانات البطاقة في نموذج Moyasar الآمن لإكمال الدفع.');
      setPaymentIntent(data);
    } catch (error) {
      setDonationMessage(error.message || 'تعذر تسجيل طلب المساهمة.');
    } finally {
      setDonationBusy(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setPasswordMessage('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/change-password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: authToken },
        body: JSON.stringify(passwordForm),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'تعذر تغيير كلمة المرور.');
      setPasswordMessage(data.message || 'تم تغيير كلمة المرور.');
      setPasswordForm({ currentPassword: '', newPassword: '' });
    } catch (error) { setPasswordMessage(error.message || 'تعذر تغيير كلمة المرور.'); }
  }

  function logout() {
    localStorage.removeItem('hedyahToken');
    setAuthToken(null);
    setCurrentUser(null);
    setAccountOpen(false);
  }

  const showingDemo = loadState === 'unavailable' || loadState === 'empty';
  const visibleInitiatives = showingDemo ? demoInitiatives : initiatives;
  const totalTarget = visibleInitiatives.reduce((sum, item) => sum + (Number(item.targetAmount ?? item.totalAmount) || 0), 0);
  const totalRaised = visibleInitiatives.reduce((sum, item) => sum + (Number(item.currentAmount) || 0), 0);

  return (
    <div className="site-shell" dir="rtl">
      <div className="utility-bar">
        <div className="page-container utility-inner">
          <span><ShieldCheck size={14} /> منصة للمساهمة المجتمعية</span>
          <span className="utility-note">رحلتك في العطاء تبدأ بخطوة</span>
        </div>
      </div>

      <header className="site-header">
        <div className="page-container header-inner">
          <a className="brand" href="#الرئيسية" aria-label="منصة هداية - الرئيسية">
            <span className="brand-mark"><Landmark size={25} strokeWidth={1.65} /></span>
            <span className="brand-copy"><strong>هداية</strong><small>منصة المبادرات المجتمعية</small></span>
          </a>
          <button className="mobile-menu-toggle" type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="القائمة">
            <Menu size={22} />
          </button>
          <nav className={`main-nav ${mobileMenuOpen ? 'is-open' : ''}`} aria-label="التنقل الرئيسي">
            <a href="#الرئيسية" onClick={() => setMobileMenuOpen(false)}>الرئيسية</a>
            <a href="#المبادرات" onClick={() => setMobileMenuOpen(false)}>المبادرات</a>
            <a href="#عن-المنصة" onClick={() => setMobileMenuOpen(false)}>عن المنصة</a>
            <a href="#الأسئلة" onClick={() => setMobileMenuOpen(false)}>الأسئلة الشائعة</a>
          </nav>
          <button className="header-action account-action" type="button" onClick={() => currentUser ? setAccountOpen(true) : (setAuthMode('login'), setAuthMessage(''), setAccountOpen(true))}>
            {currentUser?.role === 'Admin' ? <><ShieldCheck size={15} /> لوحة الإدارة</> : currentUser ? <><Users size={15} /> {currentUser.firstName}</> : <><LogIn size={15} /> دخول / حساب جديد</>}
          </button>
        </div>
      </header>

      <main>
        {paymentReturnMessage && <div className="page-container payment-result" role="status">{paymentReturnMessage}</div>}
        <section className="hero-section" id="الرئيسية">
          <div className="hero-pattern" aria-hidden="true" />
          <div className="page-container hero-layout">
            <div className="hero-content">
              <div className="eyebrow"><span /> عطاءٌ يبقى أثره</div>
              <h1>معًا نعتني<br /><em>ببيوت الله</em></h1>
              <p>مساحة تجمع المبادرات المجتمعية وتصل أثر عطائك إلى حيث يصنع فرقًا في بيوت الله.</p>
              <div className="hero-actions">
                <a className="button button-primary" href="#المبادرات">تعرّف على المبادرات <ArrowLeft size={17} /></a>
                <a className="text-link" href="#عن-المنصة">اكتشف هداية <ArrowUpLeft size={16} /></a>
              </div>
              <div className="hero-trust"><span className="trust-icon"><Check size={14} /></span> خطوات واضحة · أثر ملموس · عطاء مستدام</div>
            </div>
            <div className="hero-visual" aria-label="رسم توضيحي لمسجد">
              <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
              <div className="visual-arch"><div className="arch-inner"><Landmark size={104} strokeWidth={1.1} /></div></div>
              <div className="floating-card floating-card-top"><span className="floating-icon"><Heart size={18} /></span><span><strong>أثرٌ يتضاعف</strong><small>بكل مساهمة كريمة</small></span></div>
              <div className="floating-card floating-card-bottom"><span className="avatar-stack"><i>ع</i><i>م</i><i>ن</i></span><span><strong>مجتمعٌ معطاء</strong><small>يصنع الفرق معًا</small></span></div>
              <span className="visual-sparkle sparkle-one"><Sparkles size={22} /></span>
              <span className="visual-sparkle sparkle-two"><Sparkles size={15} /></span>
            </div>
          </div>
          <div className="hero-bottom-line" />
        </section>

        <section className="impact-strip page-container" aria-label="ملخص المبادرات">
          <div className="impact-intro"><span className="impact-icon"><Heart size={19} /></span><span><strong>العطاء يصنع فرقًا</strong><small>كل مساهمة تقرّبنا من أثر أكبر</small></span></div>
          <div className="impact-stat"><strong>{formatMoney(visibleInitiatives.length)}</strong><span>مبادرات مجتمعية</span></div>
          <div className="impact-stat"><strong>{formatMoney(totalRaised)} <small>ر.س</small></strong><span>إجمالي المساهمات</span></div>
          <div className="impact-stat"><strong>{formatMoney(totalTarget)} <small>ر.س</small></strong><span>مستهدف المبادرات</span></div>
        </section>

        <section className="initiatives-section section-block" id="المبادرات">
          <div className="page-container">
            <div className="section-heading">
              <div><div className="eyebrow eyebrow-muted">مسارات العطاء</div><h2>مبادرات تستحق أن نكون جزءًا منها</h2><p>اختر المبادرة الأقرب إليك، وتعرّف على مستهدفها وأثرها.</p></div>
              <a className="view-all" href="#المبادرات">جميع المبادرات <ArrowLeft size={16} /></a>
            </div>

            {loadState === 'loading' && <div className="status-message">جارٍ تحميل المبادرات...</div>}
            {loadState === 'unavailable' && <div className="demo-notice"><CircleHelp size={16} /><span>نعرض نماذج توضيحية للتصميم؛ المبادرات والأرقام هنا تجريبية وليست بيانات فعلية.</span></div>}
            {loadState === 'empty' && <div className="demo-notice"><CircleHelp size={16} /><span>لا توجد مبادرات مسجلة حاليًا؛ تظهر أدناه نماذج توضيحية للتصميم فقط.</span></div>}
            {loadState === 'ready' && visibleInitiatives.some((item) => item.isDemo) && <div className="demo-notice"><CircleHelp size={16} /><span>المبادرات الموسومة «تجريبية» لعرض وظائف الموقع فقط، ولا تمثل حملات فعلية أو طلبات تبرع حقيقية.</span></div>}

            <div className="initiative-grid">
              {visibleInitiatives.map((item, index) => {
                const target = Number(item.targetAmount ?? item.totalAmount) || 0;
                const raised = Number(item.currentAmount) || 0;
                const progress = target ? Math.min(100, Math.round((raised / target) * 100)) : 0;
                return (
                  <article className="initiative-card" key={item._id}>
                    <div className={`card-art card-art-${index + 1}`}>
                      <span className="card-category"><InitiativeIcon type={item.iconType} /> {item.category || 'مبادرة مجتمعية'}</span>
                      <span className="card-number">0{index + 1}</span>
                      {item.isDemo && <span className="demo-card-label">تجريبية</span>}
                      <div className="art-lines" aria-hidden="true" />
                    </div>
                    <div className="card-body">
                      <h3>{item.title}</h3>
                      <p>{item.description || 'ساهم في دعم هذه المبادرة وصناعة أثر مستدام للمجتمع.'}</p>
                      <div className="progress-labels"><span>تحقق من المستهدف</span><strong>{formatMoney(progress)}٪</strong></div>
                      <div className="progress-track" role="progressbar" aria-label={`نسبة إنجاز ${item.title}`} aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${progress}%` }} /></div>
                      <div className="amount-row"><span><strong>{formatMoney(raised)}</strong> ر.س تم جمعها</span><span>المستهدف <strong>{formatMoney(target)}</strong> ر.س</span></div>
                      <button className="card-link" type="button" onClick={() => setActiveInitiative(item)}>تفاصيل المبادرة <ArrowLeft size={16} /></button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="about-section section-block" id="عن-المنصة">
          <div className="page-container about-layout">
            <div className="about-emblem"><span><Landmark size={43} strokeWidth={1.25} /></span><i /><i /><i /></div>
            <div className="about-copy"><div className="eyebrow eyebrow-muted">عن هداية</div><h2>حين يجتمع العطاء،<br />يكبر الأثر.</h2><p>هداية منصة تجمع المبادرات في مكان واحد، وتمنح كل مساهم صورة واضحة عن هدف المبادرة وما تحقق منها. لأن العطاء الواعي يبدأ بالوضوح، ويستمر بالثقة.</p><div className="about-values"><span><ShieldCheck size={17} /> وضوح في الأثر</span><span><Users size={17} /> مساهمة مجتمعية</span><span><Heart size={17} /> عطاء مستدام</span></div></div>
            <div className="about-quote"><span>“</span><p>وما تقدّموا لأنفسكم من خيرٍ تجدوه عند الله</p><small>البقرة، ١١٠</small></div>
          </div>
        </section>

        <section className="faq-section section-block" id="الأسئلة">
          <div className="page-container faq-layout">
            <div><div className="eyebrow eyebrow-muted">نوضح لك</div><h2>أسئلة شائعة</h2><p>إجابات مختصرة تساعدك على التعرّف إلى المنصة.</p></div>
            <div className="faq-list">
              <details><summary>كيف أتعرف على تفاصيل المبادرة؟ <ChevronDown size={18} /></summary><p>اختر «تفاصيل المبادرة» للاطلاع على وصفها ومبلغها المستهدف ونسبة التقدم.</p></details>
              <details><summary>كيف تُعرض المساهمات في المنصة؟ <ChevronDown size={18} /></summary><p>تعرض كل مبادرة إجمالي ما جُمع مقارنةً بمبلغها المستهدف، لتكون الصورة واضحة للزائر.</p></details>
              <details><summary>هل الأرقام الظاهرة حقيقية؟ <ChevronDown size={18} /></summary><p>عند تعذر الاتصال بقاعدة البيانات تظهر نماذج توضيحية معلّمة بوضوح. الأرقام الفعلية تُحمّل من بيانات المبادرات المسجلة.</p></details>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="page-container footer-main"><a className="brand brand-footer" href="#الرئيسية"><span className="brand-mark"><Landmark size={23} /></span><span className="brand-copy"><strong>هداية</strong><small>منصة المبادرات المجتمعية</small></span></a><p>عطاءٌ يصل، وأثرٌ يبقى.</p><a className="back-top" href="#الرئيسية">العودة للأعلى ↑</a></div>
        <div className="page-container footer-bottom"><span>© {new Date().getFullYear()} منصة هداية</span><span>صُممت لتقريب أثر العطاء</span></div>
      </footer>

      {activeInitiative && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveInitiative(null); }}>
          <section className="initiative-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button className="modal-close" type="button" onClick={() => setActiveInitiative(null)} aria-label="إغلاق">×</button>
            <span className="modal-icon"><InitiativeIcon type={activeInitiative.iconType} /></span>
            {showingDemo && <span className="modal-demo-label">نموذج توضيحي</span>}
            <div className="eyebrow eyebrow-muted">تفاصيل المبادرة</div>
            <h2 id="modal-title">{activeInitiative.title}</h2>
            <p>{activeInitiative.description || 'ساهم في دعم هذه المبادرة وصناعة أثر مستدام للمجتمع.'}</p>
            <div className="modal-summary"><span>المبلغ المستهدف <strong>{formatMoney(activeInitiative.targetAmount ?? activeInitiative.totalAmount)} ر.س</strong></span><span>تم جمعه <strong>{formatMoney(activeInitiative.currentAmount)} ر.س</strong></span></div>
            {currentUser ? (
              paymentIntent ? (
                <div className="payment-checkout"><div className="mysr-form" /><button className="auth-switch" type="button" onClick={() => { setPaymentIntent(null); setDonationMessage(''); }}>تغيير مبلغ المساهمة</button></div>
              ) : (
                <form className="donation-form" onSubmit={submitDonation}>
                  <label htmlFor="donation-amount">مبلغ المساهمة (ريال)</label>
                  <div className="donation-entry"><input id="donation-amount" type="number" min="1" step="0.01" required value={donationAmount} onChange={(event) => setDonationAmount(event.target.value)} /><button type="submit" disabled={donationBusy}>{donationBusy ? 'جارٍ تجهيز الدفع...' : 'المتابعة إلى الدفع'}</button></div>
                  <div className="modal-note"><ShieldCheck size={17} /> تُعالج البطاقة في نموذج Moyasar. لا يُسجل الأثر إلا بعد تأكيد الدفع من الخادم.</div>
                  {donationMessage && <p className="form-message" role="status">{donationMessage}</p>}
                </form>
              )
            ) : (
              <div className="login-to-donate"><div className="modal-note"><ShieldCheck size={17} /> سجّل الدخول لإنشاء طلب مساهمة تجريبي. لا يوجد خصم مالي.</div><button type="button" onClick={() => { setAuthMode('login'); setAuthMessage(''); setAccountOpen(true); }}>دخول أو إنشاء حساب <ArrowLeft size={15} /></button></div>
            )}
          </section>
        </div>
      )}

      {accountOpen && (
        <div className="modal-backdrop account-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAccountOpen(false); }}>
          <section className="initiative-modal account-modal" role="dialog" aria-modal="true" aria-labelledby="account-title">
            <button className="modal-close" type="button" onClick={() => setAccountOpen(false)} aria-label="إغلاق"><X size={18} /></button>
            {currentUser ? (
              <>
                <span className="modal-icon"><Users size={23} /></span>
                <div className="eyebrow eyebrow-muted">حسابك في هداية</div>
                <h2 id="account-title">مرحبًا، {currentUser.firstName}</h2>
                <p>{currentUser.email}</p>
                <div className="modal-summary"><span>إجمالي التبرعات المؤكدة<strong>{formatMoney(currentUser.totalDonations)} ر.س</strong></span><span>طلبات المساهمة<strong>{formatMoney(currentUser.donationHistory?.length || 0)}</strong></span></div>
                <div className="account-history"><strong>سجل المساهمات</strong>{currentUser.donationHistory?.length ? currentUser.donationHistory.map((donation) => <div className="history-row" key={donation._id}><span>{donation.initiativeId?.title || 'مبادرة'}</span><span>{formatMoney(donation.amount)} ر.س · {donation.paymentStatus === 'success' ? 'مؤكد' : 'معلّق'}</span></div>) : <p>لا توجد طلبات مساهمة حتى الآن.</p>}</div>
                {currentUser.role === 'Admin' && <section className="admin-panel" dir="rtl">
                  <div className="admin-heading"><ShieldCheck size={18} /><div><strong>إدارة المبادرات</strong><small>إضافة المبادرات وتحديثها مباشرة في المنصة</small></div></div>
                  <form className="auth-form" onSubmit={saveInitiative}>
                    <label>اسم المبادرة<input required minLength="5" maxLength="200" value={adminForm.title} onChange={(event) => setAdminForm({ ...adminForm, title: event.target.value })} /></label>
                    <label>وصف المبادرة<textarea required minLength="5" maxLength="1000" rows="3" value={adminForm.description} onChange={(event) => setAdminForm({ ...adminForm, description: event.target.value })} /></label>
                    <div className="name-fields"><label>المبلغ المستهدف (ر.س)<input type="number" required min="10" value={adminForm.targetAmount} onChange={(event) => setAdminForm({ ...adminForm, targetAmount: event.target.value })} /></label><label>الأيقونة<select value={adminForm.iconType} onChange={(event) => setAdminForm({ ...adminForm, iconType: event.target.value })}><option value="mosque">المسجد</option><option value="water">سقيا الماء</option><option value="book">المعرفة</option><option value="heart">العطاء</option><option value="nature">البيئة</option></select></label></div>
                    <label className="admin-active"><input type="checkbox" checked={adminForm.isActive} onChange={(event) => setAdminForm({ ...adminForm, isActive: event.target.checked })} /> إظهار المبادرة للزوار</label>
                    <button className="auth-submit" type="submit" disabled={adminBusy}>{adminBusy ? 'جارٍ الحفظ...' : adminEditing ? 'حفظ التعديلات' : 'إضافة المبادرة'}</button>
                    {adminEditing && <button className="auth-switch" type="button" onClick={() => { setAdminEditing(null); setAdminForm({ title: '', description: '', targetAmount: '', iconType: 'mosque', isActive: true }); }}>إلغاء التعديل</button>}
                    {adminMessage && <p className="form-message" role="status">{adminMessage}</p>}
                  </form>
                <div className="admin-list"><strong>المبادرات المسجلة ({adminInitiatives.length})</strong>{adminInitiatives.length ? adminInitiatives.map((item) => <div className="admin-row" key={item._id}><span><b>{item.title}</b><small>{item.isActive === false ? 'مخفية' : 'ظاهرة'} · المستهدف {formatMoney(item.targetAmount)} ر.س</small></span><span className="admin-row-actions"><button type="button" onClick={() => editInitiative(item)}>تعديل</button><button type="button" className="admin-delete" disabled={adminBusy} onClick={() => deleteInitiative(item._id)}>حذف</button></span></div>) : <p>لا توجد مبادرات في قاعدة البيانات.</p>}</div>
                  <form className="auth-form password-change-form" onSubmit={changePassword}>
                    <strong>تغيير كلمة مرور المشرف</strong>
                    <label>كلمة المرور الحالية<input type="password" required autoComplete="current-password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} /></label>
                    <label>كلمة المرور الجديدة<input type="password" required minLength="8" maxLength="120" autoComplete="new-password" value={passwordForm.newPassword} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} /></label>
                    <button className="auth-submit" type="submit">تغيير كلمة المرور</button>
                    {passwordMessage && <p className="form-message" role="status">{passwordMessage}</p>}
                  </form>
                </section>}
                <button className="logout-button" type="button" onClick={logout}><LogOut size={15} /> تسجيل الخروج</button>
              </>
            ) : (
              <>
                <span className="modal-icon"><LogIn size={23} /></span>
                <div className="eyebrow eyebrow-muted">حساب هداية</div>
                <h2 id="account-title">{authMode === 'signup' ? 'إنشاء حساب جديد' : authMode === 'admin' ? 'دخول المشرف' : authMode === 'forgot' ? 'استعادة كلمة المرور' : authMode === 'reset' ? 'تعيين كلمة مرور جديدة' : 'تسجيل الدخول'}</h2>
                <p>{authMode === 'admin' ? 'الدخول مخصص لحسابات المشرفين المعتمدة.' : authMode === 'forgot' ? 'أدخل بريدك الإلكتروني وسنرسل لك رابط الاستعادة.' : authMode === 'reset' ? 'اختر كلمة مرور جديدة لحسابك.' : 'سجّل دخولك لمتابعة طلبات المساهمة وسجلّك.'}</p>
                <form className="auth-form" onSubmit={authMode === 'forgot' || authMode === 'reset' ? submitPasswordRecovery : submitAuth}>
                  {authMode === 'signup' && <div className="name-fields"><label>الاسم الأول<input required minLength="2" value={authForm.firstName} onChange={(event) => setAuthForm({ ...authForm, firstName: event.target.value })} autoComplete="given-name" /></label><label>اسم العائلة<input required minLength="2" value={authForm.lastName} onChange={(event) => setAuthForm({ ...authForm, lastName: event.target.value })} autoComplete="family-name" /></label></div>}
                  {authMode !== 'reset' && <label>البريد الإلكتروني<input type="email" required value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} autoComplete="email" /></label>}
                  {authMode !== 'forgot' && <label>كلمة المرور<input type="password" required minLength="8" maxLength="120" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} autoComplete={authMode === 'login' || authMode === 'admin' ? 'current-password' : 'new-password'} /></label>}
                  {authMessage && <p className="form-message" role="alert">{authMessage}</p>}
                  <button className="auth-submit" type="submit" disabled={authBusy}>{authBusy ? 'جارٍ الإرسال...' : authMode === 'signup' ? 'إنشاء الحساب' : authMode === 'forgot' ? 'إرسال رابط الاستعادة' : authMode === 'reset' ? 'حفظ كلمة المرور' : 'دخول'}</button>
                </form>
                {authMode === 'login' && <button className="auth-switch" type="button" onClick={() => { setAuthMode('forgot'); setAuthMessage(''); }}>نسيت كلمة المرور؟</button>}
                {authMode !== 'forgot' && authMode !== 'reset' && <button className="auth-switch" type="button" onClick={() => { setAuthMode(authMode === 'signup' ? 'login' : authMode === 'admin' ? 'login' : 'signup'); setAuthMessage(''); }}>{authMode === 'signup' ? 'لديك حساب؟ سجّل الدخول' : authMode === 'admin' ? 'العودة لدخول المستخدمين' : 'مستخدم جديد؟ أنشئ حسابًا'}</button>}
                {(authMode === 'forgot' || authMode === 'reset') && <button className="auth-switch" type="button" onClick={() => { setAuthMode('login'); setAuthMessage(''); window.history.replaceState({}, '', '/'); }}>العودة لتسجيل الدخول</button>}
                {authMode === 'login' && <button className="auth-switch admin-login-link" type="button" onClick={() => { setAuthMode('admin'); setAuthMessage(''); }}>دخول المشرفين</button>}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
