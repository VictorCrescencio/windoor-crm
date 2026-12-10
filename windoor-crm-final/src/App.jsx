import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  LayoutDashboard, LayoutGrid, CalendarClock, Users, Handshake, FileText,
  BarChart3, UserCog, Settings, Search, Bell, LogOut, Plus, X, Phone,
  MessageCircle, Mail, MapPin, Flame, Thermometer, Snowflake, Clock,
  AlertTriangle, CheckCircle2, TrendingUp, TrendingDown, ChevronRight,
  ChevronLeft, Building2, HardHat, Ruler, Menu, Filter, Trash2, Edit3,
  DollarSign, Target, Percent, ClipboardList, PlusCircle, Paperclip,
  ArrowRight, MoreHorizontal, ShieldCheck, Upload, KeyRound
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from "recharts";

import { supabase } from "./lib/supabaseClient";
import * as authService from "./services/authService";
import * as profilesService from "./services/profilesService";
import * as clientsService from "./services/clientsService";
import * as worksService from "./services/worksService";
import * as opportunitiesService from "./services/opportunitiesService";
import * as quotesService from "./services/quotesService";
import * as partnersService from "./services/partnersService";
import * as timelineService from "./services/timelineService";
import { getSignedUrl } from "./services/storageService";
import { mapOpportunityRow, mapPartnerRow, mapProfileRow } from "./lib/adapters";

/* =========================================================================
   WINDOOR ALUMINIUM — CRM COMERCIAL
   Kanban, follow-up, agenda, dashboards, relatórios, parceiros
   Persistência: Supabase (Postgres + Auth + Storage) — ver src/services/*
   ========================================================================= */

/* ---------------------------- DESIGN TOKENS ---------------------------- */
const FONTS_LINK = "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap";

const GlobalStyle = () => (
  <style>{`
    @import url('${FONTS_LINK}');
    :root{
      --bg:#F4F5F3;
      --surface:#FFFFFF;
      --surface-2:#FBFBFA;
      --ink:#1B2228;
      --ink-soft:#5B6670;
      --ink-faint:#8B949C;
      --line:#E2E5E3;
      --line-strong:#CBD0CD;
      --primary:#2E4756;
      --primary-dark:#1E313C;
      --accent:#9C6B3F;
      --accent-soft:#F1E6D8;
      --success:#3F7D58;
      --success-soft:#E4F1E8;
      --danger:#B23B3B;
      --danger-soft:#F8E6E6;
      --warn:#C99A3D;
      --warn-soft:#FBF1DD;
      --info:#3B6EA5;
      --info-soft:#E7EEF6;
      --radius:10px;
      --shadow-sm: 0 1px 2px rgba(27,34,40,0.06);
      --shadow-md: 0 4px 16px rgba(27,34,40,0.08);
      --shadow-lg: 0 12px 32px rgba(27,34,40,0.14);
    }
    *{box-sizing:border-box;}
    .wd-root{
      font-family:'Inter', sans-serif;
      color:var(--ink);
      background:var(--bg);
      min-height:100%;
      -webkit-font-smoothing:antialiased;
    }
    .wd-display{ font-family:'Space Grotesk', sans-serif; letter-spacing:-0.01em; }
    .wd-mono{ font-family:'IBM Plex Mono', monospace; }
    .wd-scrollbar::-webkit-scrollbar{ width:8px; height:8px; }
    .wd-scrollbar::-webkit-scrollbar-thumb{ background:var(--line-strong); border-radius:8px; }
    .wd-scrollbar::-webkit-scrollbar-track{ background:transparent; }
    button{ font-family:inherit; cursor:pointer; }
    input,select,textarea{ font-family:inherit; }
    .wd-focus:focus-visible{ outline:2px solid var(--primary); outline-offset:2px; }

    .wd-rail{
      height:4px;
      background:linear-gradient(90deg, var(--line-strong) 0%, var(--surface) 8%, var(--line-strong) 16%, var(--surface) 24%, var(--line-strong) 32%, var(--surface) 40%, var(--line-strong) 48%, var(--surface) 56%, var(--line-strong) 64%, var(--surface) 72%, var(--line-strong) 80%, var(--surface) 88%, var(--line-strong) 96%);
      border-radius:2px 2px 0 0;
    }
    .wd-card-mitre{
      clip-path: polygon(0 8px, 8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%);
    }
    @media (prefers-reduced-motion: no-preference){
      .wd-transition{ transition: all 0.15s ease; }
    }
  `}</style>
);

/* ------------------------------ CONSTANTS ------------------------------ */
const STAGES = [
  { id: "lead_recebido", label: "Lead Recebido", color: "#8B949C" },
  { id: "lead_qualificado", label: "Lead Qualificado", color: "#3B6EA5" },
  { id: "orcamento_apresentado", label: "Orçamento Apresentado", color: "#C99A3D" },
  { id: "negociacao", label: "Negociação", color: "#9C6B3F" },
  { id: "venda_fechada", label: "Venda Fechada", color: "#3F7D58" },
  { id: "lead_perdido", label: "Lead Perdido", color: "#B23B3B" },
];
const ACTIVE_STAGE_IDS = ["lead_recebido", "lead_qualificado", "orcamento_apresentado", "negociacao"];
const STAGE_MAP = Object.fromEntries(STAGES.map(s => [s.id, s]));

const CLIENT_TYPES = ["Cliente Final", "Arquiteto", "Engenheiro", "Construtora", "Incorporadora", "Empreiteiro", "Outro"];
const SOURCES = ["WhatsApp", "Instagram", "Facebook", "Site", "Showroom", "Indicação", "Tráfego Pago", "Prospecção", "Parceiro", "Outro"];
const WORK_TYPES = ["Residencial", "Comercial", "Condomínio", "Industrial", "Outro"];
const NEXT_ACTIONS = ["Ligar", "Enviar WhatsApp", "Enviar orçamento", "Revisar orçamento", "Agendar visita", "Visitar cliente", "Solicitar projeto", "Fazer follow-up", "Negociar condição", "Outro"];
const ACTIVITY_TYPES = ["Ligação", "WhatsApp", "E-mail", "Reunião", "Visita", "Envio de orçamento", "Follow-up", "Negociação", "Observação"];
const LOSS_REASONS = ["Preço", "Concorrente", "Prazo", "Cliente desistiu", "Obra parada", "Projeto cancelado", "Sem retorno", "Condição de pagamento", "Produto não atendido", "Outro"];
const PARTNER_TYPES = ["Arquitetos", "Engenheiros", "Construtoras", "Incorporadoras", "Empreiteiros", "Designers", "Outros"];
const QUOTE_STATUS = ["Em elaboração", "Enviado", "Revisão", "Aprovado", "Recusado"];

const TEMP_META = {
  Quente: { icon: Flame, color: "var(--danger)", bg: "var(--danger-soft)" },
  Morno: { icon: Thermometer, color: "var(--warn)", bg: "var(--warn-soft)" },
  Frio: { icon: Snowflake, color: "var(--info)", bg: "var(--info-soft)" },
};

/* --------------------------- USUÁRIOS & PERMISSÕES ------------------------ */
const ROLE_LABEL = { admin: "Administrador", supervisor: "Supervisor", vendedor: "Vendedor" };

const PERMISSIONS = [
  { key: "view_dashboard", label: "Ver Dashboard" },
  { key: "view_pipeline", label: "Ver Pipeline / CRM" },
  { key: "view_agenda", label: "Ver Agenda" },
  { key: "view_clientes", label: "Ver Clientes" },
  { key: "view_parceiros", label: "Ver Parceiros" },
  { key: "view_orcamentos", label: "Ver Orçamentos" },
  { key: "anexar_orcamentos", label: "Anexar PDF em orçamentos" },
  { key: "view_vendas", label: "Ver Vendas" },
  { key: "view_relatorios", label: "Ver Relatórios" },
  { key: "view_equipe", label: "Ver Equipe" },
  { key: "manage_users", label: "Gerenciar usuários e permissões" },
  { key: "manage_settings", label: "Gerenciar configurações" },
  { key: "delete_records", label: "Excluir registros" },
];
const ALL_PERMISSION_KEYS = PERMISSIONS.map(p => p.key);

const DEFAULT_PERMISSIONS_BY_ROLE = {
  admin: [...ALL_PERMISSION_KEYS],
  supervisor: ALL_PERMISSION_KEYS.filter(k => k !== "manage_users"),
  vendedor: ["view_dashboard", "view_pipeline", "view_agenda", "view_clientes", "view_parceiros", "view_orcamentos", "anexar_orcamentos", "view_vendas"],
};

function userPermissions(user) {
  if (!user) return [];
  if (Array.isArray(user.permissions)) return user.permissions;
  return DEFAULT_PERMISSIONS_BY_ROLE[user.role] || [];
}
function hasPermission(user, key) {
  return userPermissions(user).includes(key);
}

/* ------------------------------- HELPERS -------------------------------- */
const todayISO = () => new Date().toISOString().slice(0, 10);
const uid = (p = "id") => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const fmtCurrency = (v) => {
  const n = Number(v || 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
};
const fmtDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d + "T00:00:00");
  if (isNaN(dt)) return "—";
  return dt.toLocaleDateString("pt-BR");
};
const fmtDateTime = (iso) => {
  if (!iso) return "—";
  const dt = new Date(iso);
  return dt.toLocaleDateString("pt-BR") + " às " + dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
};
const daysDiff = (dateStr) => {
  if (!dateStr) return null;
  const today = new Date(todayISO() + "T00:00:00");
  const d = new Date(dateStr + "T00:00:00");
  return Math.round((d - today) / 86400000);
};
const followupStatus = (opp) => {
  if (!ACTIVE_STAGE_IDS.includes(opp.stage)) return "none";
  if (!opp.nextContactDate) return "missing";
  const diff = daysDiff(opp.nextContactDate);
  if (diff < 0) return "overdue";
  if (diff === 0) return "today";
  return "future";
};
const initials = (name = "") => name.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

const fmtFileSize = (bytes) => {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
};
// PDFs agora vão direto para o Storage privado do Supabase (bucket
// "orcamentos"), nunca como Base64/DataURL. Ver src/services/storageService.js
// e src/services/quotesService.js.

/* ------------------------------- UI ATOMS -------------------------------- */
function Avatar({ name, size = 32 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", background: "var(--primary)", color: "#fff",
      display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.38, fontWeight: 700,
      flexShrink: 0, fontFamily: "'Space Grotesk', sans-serif"
    }}>{initials(name)}</div>
  );
}

function Badge({ children, color, bg }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 100,
      fontSize: 11.5, fontWeight: 600, color: color || "var(--ink-soft)", background: bg || "var(--surface-2)",
      border: `1px solid ${color ? color + "33" : "var(--line)"}`, whiteSpace: "nowrap"
    }}>{children}</span>
  );
}

function TempBadge({ temp }) {
  const meta = TEMP_META[temp] || TEMP_META.Morno;
  const Icon = meta.icon;
  return <Badge color={meta.color} bg={meta.bg}><Icon size={11} />{temp}</Badge>;
}

function FollowupBadge({ opp }) {
  const status = followupStatus(opp);
  if (status === "overdue") {
    const d = Math.abs(daysDiff(opp.nextContactDate));
    return <Badge color="var(--danger)" bg="var(--danger-soft)"><AlertTriangle size={11} />{d === 0 ? "Atrasado" : `${d}d atrasado`}</Badge>;
  }
  if (status === "today") return <Badge color="var(--warn)" bg="var(--warn-soft)"><Clock size={11} />Hoje</Badge>;
  if (status === "missing") return <Badge color="var(--danger)" bg="var(--danger-soft)"><AlertTriangle size={11} />Sem data</Badge>;
  if (status === "future") return <Badge color="var(--ink-soft)"><Clock size={11} />{fmtDate(opp.nextContactDate)}</Badge>;
  return null;
}

function Button({ children, variant = "primary", size = "md", icon: Icon, onClick, type = "button", disabled, style }) {
  const sizes = { sm: { padding: "6px 10px", fontSize: 12.5 }, md: { padding: "9px 14px", fontSize: 13.5 }, lg: { padding: "12px 18px", fontSize: 14.5 } };
  const variants = {
    primary: { background: "var(--primary)", color: "#fff", border: "1px solid var(--primary)" },
    accent: { background: "var(--accent)", color: "#fff", border: "1px solid var(--accent)" },
    outline: { background: "var(--surface)", color: "var(--ink)", border: "1px solid var(--line-strong)" },
    ghost: { background: "transparent", color: "var(--ink-soft)", border: "1px solid transparent" },
    danger: { background: "var(--danger)", color: "#fff", border: "1px solid var(--danger)" },
    success: { background: "var(--success)", color: "#fff", border: "1px solid var(--success)" },
  };
  return (
    <button
      type={type} onClick={onClick} disabled={disabled}
      className="wd-transition wd-focus"
      style={{
        ...sizes[size], ...variants[variant], borderRadius: 8, fontWeight: 600, display: "inline-flex",
        alignItems: "center", gap: 6, opacity: disabled ? 0.5 : 1, cursor: disabled ? "not-allowed" : "pointer", ...style
      }}
    >
      {Icon && <Icon size={size === "lg" ? 17 : 15} />}
      {children}
    </button>
  );
}

function Field({ label, children, required, hint, full }) {
  return (
    <div style={{ gridColumn: full ? "1 / -1" : undefined }}>
      <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 5 }}>
        {label}{required && <span style={{ color: "var(--danger)" }}> *</span>}
      </label>
      {children}
      {hint && <div style={{ fontSize: 11, color: "var(--ink-faint)", marginTop: 3 }}>{hint}</div>}
    </div>
  );
}

const inputStyle = {
  width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid var(--line-strong)",
  fontSize: 13.5, background: "var(--surface)", color: "var(--ink)"
};
const Input = (props) => <input {...props} className="wd-focus" style={{ ...inputStyle, ...props.style }} />;
const Select = ({ children, ...props }) => <select {...props} className="wd-focus" style={{ ...inputStyle, ...props.style }}>{children}</select>;
const TextArea = (props) => <textarea {...props} className="wd-focus" style={{ ...inputStyle, resize: "vertical", minHeight: 64, ...props.style }} />;

function Modal({ title, subtitle, onClose, children, width = 560, footer }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(27,34,40,0.45)", display: "flex", alignItems: "center",
      justifyContent: "center", zIndex: 100, padding: 16
    }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{
        background: "var(--surface)", borderRadius: 14, width: "100%", maxWidth: width, maxHeight: "88vh",
        display: "flex", flexDirection: "column", boxShadow: "var(--shadow-lg)"
      }}>
        <div style={{ padding: "18px 22px", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div className="wd-display" style={{ fontSize: 17, fontWeight: 700 }}>{title}</div>
            {subtitle && <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 2 }}>{subtitle}</div>}
          </div>
          <button onClick={onClose} className="wd-transition" style={{ background: "var(--surface-2)", border: "none", borderRadius: 8, padding: 6, color: "var(--ink-soft)" }}><X size={16} /></button>
        </div>
        <div className="wd-scrollbar" style={{ padding: 22, overflowY: "auto", flex: 1 }}>{children}</div>
        {footer && <div style={{ padding: "14px 22px", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "flex-end", gap: 10 }}>{footer}</div>}
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, icon: Icon, accent }) {
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 16, flex: 1, minWidth: 150, boxShadow: "var(--shadow-sm)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ fontSize: 12, color: "var(--ink-soft)", fontWeight: 600 }}>{label}</div>
        {Icon && <div style={{ background: accent ? "var(--accent-soft)" : "var(--surface-2)", padding: 6, borderRadius: 8 }}><Icon size={14} color={accent ? "var(--accent)" : "var(--ink-soft)"} /></div>}
      </div>
      <div className="wd-display" style={{ fontSize: 24, fontWeight: 700, marginTop: 8 }}>{value}</div>
      {sub && <div style={{ fontSize: 11.5, color: "var(--ink-faint)", marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

/* ------------------------------ LOGIN SCREEN ------------------------------ */
function LoginScreen({ onAuthenticated }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!email.trim() || !password.trim()) { setError("Informe e-mail e senha."); return; }
    setError("");
    setLoading(true);
    try {
      const { data, error: signInError } = await authService.signIn(email, password);
      if (signInError) {
        setError("E-mail ou senha inválidos.");
        return;
      }
      const userId = data?.user?.id;
      const { data: profileRow, error: profileError } = await profilesService.getProfileById(userId);
      if (profileError || !profileRow) {
        setError("Login efetuado, mas não encontramos seu perfil de acesso. Fale com um administrador.");
        return;
      }
      const profile = mapProfileRow(profileRow);
      if (profile.active === false) {
        setError("Este usuário está inativo. Fale com um administrador.");
        return;
      }
      onAuthenticated(profile);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="wd-root" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 920, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0, background: "var(--surface)", borderRadius: 16, overflow: "hidden", boxShadow: "var(--shadow-lg)" }}>
        <div style={{ background: "var(--primary-dark)", color: "#fff", padding: 40, display: "flex", flexDirection: "column", justifyContent: "space-between", position: "relative" }}>
          <div className="wd-rail" style={{ position: "absolute", top: 0, left: 0, right: 0 }} />
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 40 }}>
              <div style={{ width: 34, height: 34, border: "2px solid var(--accent)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Ruler size={16} color="var(--accent)" />
              </div>
              <div className="wd-display" style={{ fontSize: 17, fontWeight: 700, letterSpacing: "0.02em" }}>WINDOOR<span style={{ color: "var(--accent)" }}>.</span></div>
            </div>
            <div className="wd-display" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.15, marginBottom: 14 }}>
              CRM Comercial<br />Windoor Aluminium
            </div>
            <p style={{ fontSize: 13.5, color: "#B9C3C9", lineHeight: 1.6, maxWidth: 320 }}>
              Se não está no CRM, não existe para a gestão. Todo lead com responsável, toda oportunidade com próxima ação.
            </p>
          </div>
          <div style={{ fontSize: 11.5, color: "#7E8C93" }}>Esquadrias de alumínio · Vidros · Soluções para obras</div>
        </div>

        <div style={{ padding: 40, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <div className="wd-display" style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Entrar</div>
          <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginBottom: 22 }}>Informe seu e-mail e senha de acesso ao CRM</div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Field label="E-mail" required>
              <Input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") handleSubmit(e); }}
                placeholder="seu.email@windoor.com"
                autoFocus
              />
            </Field>
            <Field label="Senha" required>
              <Input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") handleSubmit(e); }}
                placeholder="••••••••"
              />
            </Field>
          </div>
          {error && <div style={{ color: "var(--danger)", fontSize: 12.5, marginTop: 10 }}>{error}</div>}
          <Button type="button" size="lg" onClick={handleSubmit} disabled={loading} style={{ width: "100%", justifyContent: "center", marginTop: 18 }}>
            {loading ? "Entrando..." : "Entrar no CRM"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- SIDEBAR ---------------------------------- */
const MENU = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, perm: "view_dashboard" },
  { id: "pipeline", label: "CRM / Pipeline", icon: LayoutGrid, perm: "view_pipeline" },
  { id: "agenda", label: "Minha Agenda", icon: CalendarClock, perm: "view_agenda" },
  { id: "clientes", label: "Clientes", icon: Users, perm: "view_clientes" },
  { id: "parceiros", label: "Parceiros", icon: Handshake, perm: "view_parceiros" },
  { id: "orcamentos", label: "Orçamentos", icon: FileText, perm: "view_orcamentos" },
  { id: "vendas", label: "Vendas", icon: DollarSign, perm: "view_vendas" },
  { id: "relatorios", label: "Relatórios", icon: BarChart3, perm: "view_relatorios" },
  { id: "equipe", label: "Equipe", icon: UserCog, perm: "view_equipe" },
  { id: "usuarios", label: "Usuários", icon: ShieldCheck, perm: "manage_users" },
  { id: "excluidos", label: "Excluídos", icon: Trash2, perm: "delete_records" },
  { id: "configuracoes", label: "Configurações", icon: Settings, perm: "manage_settings" },
];

function Sidebar({ user, view, setView, collapsed, setCollapsed, onLogout }) {
  const items = MENU.filter(m => hasPermission(user, m.perm));
  return (
    <div style={{
      width: collapsed ? 64 : 224, background: "var(--primary-dark)", color: "#fff", display: "flex",
      flexDirection: "column", flexShrink: 0, transition: "width 0.15s ease", position: "sticky", top: 0, height: "100vh"
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "20px 16px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
        <div style={{ width: 30, height: 30, border: "2px solid var(--accent)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Ruler size={14} color="var(--accent)" />
        </div>
        {!collapsed && <div className="wd-display" style={{ fontSize: 15, fontWeight: 700 }}>WINDOOR<span style={{ color: "var(--accent)" }}>.</span></div>}
        <button onClick={() => setCollapsed(c => !c)} style={{ marginLeft: "auto", background: "none", border: "none", color: "#8CA0AB" }}>
          <Menu size={16} />
        </button>
      </div>
      <div style={{ flex: 1, padding: "12px 10px", overflowY: "auto" }} className="wd-scrollbar">
        {items.map(item => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button key={item.id} onClick={() => setView(item.id)}
              className="wd-transition"
              style={{
                display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "9px 10px", marginBottom: 2,
                borderRadius: 8, border: "none", background: active ? "rgba(156,107,63,0.22)" : "transparent",
                color: active ? "#fff" : "#AAB8BF", fontSize: 13, fontWeight: 600, textAlign: "left",
                borderLeft: active ? "2px solid var(--accent)" : "2px solid transparent"
              }}>
              <Icon size={16} style={{ flexShrink: 0 }} />
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </div>
      <div style={{ padding: 12, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Avatar name={user.name} size={28} />
          {!collapsed && <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.name}</div>
            <div style={{ fontSize: 10.5, color: "#8CA0AB" }}>{{ admin: "Administrador", supervisor: "Supervisor", vendedor: "Vendedor" }[user.role]}</div>
          </div>}
        </div>
        <button onClick={onLogout} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", background: "none", border: "none", color: "#8CA0AB", fontSize: 12, padding: "6px 4px" }}>
          <LogOut size={14} /> {!collapsed && "Sair"}
        </button>
      </div>
    </div>
  );
}

/* -------------------------------- TOPBAR ----------------------------------- */
function Topbar({ title, subtitle, search, setSearch, notifications }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ padding: "18px 26px", borderBottom: "1px solid var(--line)", background: "var(--surface)", display: "flex", alignItems: "center", gap: 20, position: "sticky", top: 0, zIndex: 20 }}>
      <div style={{ flex: "0 0 auto" }}>
        <div className="wd-display" style={{ fontSize: 19, fontWeight: 700 }}>{title}</div>
        {subtitle && <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>{subtitle}</div>}
      </div>
      <div style={{ flex: 1, maxWidth: 340, position: "relative" }}>
        <Search size={15} style={{ position: "absolute", left: 11, top: 10, color: "var(--ink-faint)" }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar cliente, telefone, obra, orçamento..."
          className="wd-focus"
          style={{ width: "100%", padding: "8px 12px 8px 32px", borderRadius: 100, border: "1px solid var(--line-strong)", fontSize: 12.5, background: "var(--surface-2)" }} />
      </div>
      <div style={{ marginLeft: "auto", position: "relative" }}>
        <button onClick={() => setOpen(o => !o)} className="wd-transition" style={{ background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 100, padding: 9, position: "relative" }}>
          <Bell size={16} color="var(--ink-soft)" />
          {notifications.length > 0 && <span style={{ position: "absolute", top: -3, right: -3, background: "var(--danger)", color: "#fff", fontSize: 9.5, fontWeight: 700, borderRadius: 100, minWidth: 16, height: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>{notifications.length}</span>}
        </button>
        {open && (
          <div style={{ position: "absolute", right: 0, top: 44, width: 320, background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, boxShadow: "var(--shadow-lg)", zIndex: 30, maxHeight: 360, overflowY: "auto" }} className="wd-scrollbar">
            <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--line)", fontWeight: 700, fontSize: 13 }}>Notificações</div>
            {notifications.length === 0 && <div style={{ padding: 16, fontSize: 12.5, color: "var(--ink-soft)" }}>Nenhuma notificação no momento.</div>}
            {notifications.map((n, i) => (
              <div key={i} style={{ padding: "11px 14px", borderBottom: "1px solid var(--line)", fontSize: 12.5, display: "flex", gap: 9 }}>
                <div style={{ marginTop: 2, color: n.tone === "danger" ? "var(--danger)" : n.tone === "warn" ? "var(--warn)" : "var(--info)" }}><Bell size={13} /></div>
                <div>{n.text}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ OPPORTUNITY CARD ---------------------------- */
function OppCard({ opp, users, onOpen, onDragStart }) {
  const resp = users.find(u => u.id === opp.responsibleId);
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, opp.id)}
      onClick={() => onOpen(opp)}
      className="wd-card-mitre wd-transition"
      style={{
        background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, padding: "12px 13px",
        marginBottom: 9, cursor: "grab", boxShadow: "var(--shadow-sm)"
      }}
      onMouseEnter={(e) => e.currentTarget.style.boxShadow = "var(--shadow-md)"}
      onMouseLeave={(e) => e.currentTarget.style.boxShadow = "var(--shadow-sm)"}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.25 }}>{opp.client.name}</div>
        <TempBadge temp={opp.temperature} />
      </div>
      <div className="wd-mono" style={{ fontSize: 15, fontWeight: 600, color: "var(--primary)", marginTop: 6 }}>
        {fmtCurrency(opp.stage === "venda_fechada" && opp.sale ? opp.sale.value : opp.estimatedValue)}
      </div>
      <div style={{ fontSize: 11, color: "var(--ink-faint)", marginTop: 2, display: "flex", alignItems: "center", gap: 4 }}>
        <MapPin size={10} /> {opp.client.city}/{opp.client.state} · {opp.work.type}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Avatar name={resp?.name || "?"} size={20} />
          <span style={{ fontSize: 11, color: "var(--ink-soft)" }}>{resp?.name?.split(" ")[0]}</span>
        </div>
        {opp.stage !== "venda_fechada" && opp.stage !== "lead_perdido" && <FollowupBadge opp={opp} />}
      </div>
      <WhatsAppButton phone={opp.client.whatsapp} fallback={opp.client.phone} compact />
    </div>
  );
}

/* -------------------------------- KANBAN ------------------------------------ */
function Kanban_({ opportunities, users, onOpen, onDropStage, filters, setFilters, currentUser }) {
  const dragId = useRef(null);
  const onDragStart = (e, id) => { dragId.current = id; e.dataTransfer.effectAllowed = "move"; };
  const onDragOver = (e) => e.preventDefault();
  const onDrop = (e, stageId) => {
    e.preventDefault();
    if (dragId.current) onDropStage(dragId.current, stageId);
    dragId.current = null;
  };

  return (
    <div style={{ display: "flex", gap: 14, overflowX: "auto", paddingBottom: 8 }} className="wd-scrollbar">
      {STAGES.map(stage => {
        const items = opportunities.filter(o => o.stage === stage.id);
        const total = items.reduce((s, o) => s + Number(o.stage === "venda_fechada" && o.sale ? o.sale.value : o.estimatedValue || 0), 0);
        return (
          <div key={stage.id} onDragOver={onDragOver} onDrop={(e) => onDrop(e, stage.id)}
            style={{ minWidth: 268, width: 268, flexShrink: 0, background: "var(--surface-2)", borderRadius: 12, border: "1px solid var(--line)", display: "flex", flexDirection: "column" }}>
            <div className="wd-rail" />
            <div style={{ padding: "12px 13px 10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: stage.color, flexShrink: 0 }} />
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>{stage.label}</div>
                <span style={{ marginLeft: "auto", fontSize: 11, color: "var(--ink-faint)", background: "var(--surface)", borderRadius: 100, padding: "1px 7px" }}>{items.length}</span>
              </div>
              <div className="wd-mono" style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 4 }}>{fmtCurrency(total)}</div>
            </div>
            <div style={{ padding: "0 10px 10px", flex: 1, minHeight: 80, maxHeight: "calc(100vh - 300px)", overflowY: "auto" }} className="wd-scrollbar">
              {items.length === 0 && <div style={{ fontSize: 11.5, color: "var(--ink-faint)", textAlign: "center", padding: "20px 8px" }}>Arraste um card para cá</div>}
              {items.map(o => <OppCard key={o.id} opp={o} users={users} onOpen={onOpen} onDragStart={onDragStart} />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ----------------------------- PIPELINE VIEW -------------------------------- */
function PipelineView({ db, setDb, currentUser, search, openOpp, requestStageChange }) {
  const [filters, setFilters] = useState({ responsibleId: "all", temperature: "all", city: "", source: "all" });
  const [showNewLead, setShowNewLead] = useState(false);

  const visibleOpps = useMemo(() => {
    let list = db.opportunities;
    if (currentUser.role === "vendedor") list = list.filter(o => o.responsibleId === currentUser.id);
    if (filters.responsibleId !== "all") list = list.filter(o => o.responsibleId === filters.responsibleId);
    if (filters.temperature !== "all") list = list.filter(o => o.temperature === filters.temperature);
    if (filters.source !== "all") list = list.filter(o => o.source === filters.source);
    if (filters.city.trim()) list = list.filter(o => o.client.city.toLowerCase().includes(filters.city.toLowerCase()));
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(o =>
        o.client.name.toLowerCase().includes(q) || o.client.phone.includes(q) || o.client.whatsapp.includes(q) ||
        (o.work.name || "").toLowerCase().includes(q) || (o.quoteNumber || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [db.opportunities, filters, currentUser, search]);

  const activeOpps = visibleOpps.filter(o => ACTIVE_STAGE_IDS.includes(o.stage));
  const pipelineTotal = activeOpps.reduce((s, o) => s + Number(o.estimatedValue || 0), 0);
  const pipelineWeighted = activeOpps.reduce((s, o) => s + Number(o.estimatedValue || 0) * (Number(o.probability || 0) / 100), 0);
  const overdue = activeOpps.filter(o => followupStatus(o) === "overdue").length;

  const onDropStage = async (oppId, stageId) => {
    const opp = db.opportunities.find(o => o.id === oppId);
    if (!opp || opp.stage === stageId) return;
    if (stageId === "venda_fechada" || stageId === "lead_perdido") {
      requestStageChange(opp, stageId);
      return;
    }
    // otimista: atualiza a UI imediatamente, depois grava no Supabase
    setDb(prev => ({
      ...prev,
      opportunities: prev.opportunities.map(o => o.id === oppId ? { ...o, stage: stageId } : o)
    }));
    const res = await opportunitiesService.moveStage(oppId, stageId);
    if (res.error) {
      alert("Não foi possível mover a oportunidade: " + res.error);
      setDb(prev => ({ ...prev, opportunities: prev.opportunities.map(o => o.id === oppId ? opp : o) })); // desfaz
      return;
    }
    await timelineService.addTimelineEvent(oppId, {
      userId: currentUser.id, type: "etapa", text: `Movido para ${STAGE_MAP[stageId].label}.`,
    });
    const fresh = await opportunitiesService.getOpportunity(oppId);
    if (!fresh.error) {
      setDb(prev => ({ ...prev, opportunities: prev.opportunities.map(o => o.id === oppId ? mapOpportunityRow(fresh.data) : o) }));
    }
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <StatCard label="Pipeline total" value={fmtCurrency(pipelineTotal)} icon={Target} />
        <StatCard label="Pipeline ponderado" value={fmtCurrency(pipelineWeighted)} icon={Percent} accent />
        <StatCard label="Oportunidades ativas" value={activeOpps.length} icon={LayoutGrid} />
        <StatCard label="Follow-ups atrasados" value={overdue} icon={AlertTriangle} sub={overdue > 0 ? "Requer atenção" : "Tudo em dia"} />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--ink-soft)", fontWeight: 600 }}><Filter size={13} /> Filtros:</div>
        {currentUser.role !== "vendedor" && (
          <Select value={filters.responsibleId} onChange={e => setFilters(f => ({ ...f, responsibleId: e.target.value }))} style={{ width: 160, padding: "6px 8px", fontSize: 12 }}>
            <option value="all">Todos vendedores</option>
            {db.users.filter(u => u.role === "vendedor").map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>
        )}
        <Select value={filters.temperature} onChange={e => setFilters(f => ({ ...f, temperature: e.target.value }))} style={{ width: 130, padding: "6px 8px", fontSize: 12 }}>
          <option value="all">Temperatura</option>
          {Object.keys(TEMP_META).map(t => <option key={t} value={t}>{t}</option>)}
        </Select>
        <Select value={filters.source} onChange={e => setFilters(f => ({ ...f, source: e.target.value }))} style={{ width: 150, padding: "6px 8px", fontSize: 12 }}>
          <option value="all">Origem</option>
          {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Input placeholder="Cidade" value={filters.city} onChange={e => setFilters(f => ({ ...f, city: e.target.value }))} style={{ width: 140, padding: "6px 8px", fontSize: 12 }} />
        <Button size="sm" icon={Plus} onClick={() => setShowNewLead(true)} style={{ marginLeft: "auto" }}>Novo Lead</Button>
      </div>

      <Kanban_ opportunities={visibleOpps} users={db.users} onOpen={openOpp} onDropStage={onDropStage} currentUser={currentUser} />

      {showNewLead && <NewLeadModal db={db} setDb={setDb} currentUser={currentUser} onClose={() => setShowNewLead(false)} onCreated={(opp) => { setShowNewLead(false); openOpp(opp); }} />}
    </div>
  );
}

/* ------------------------------ NEW LEAD MODAL ------------------------------- */
function NewLeadModal({ db, setDb, currentUser, onClose, onCreated }) {
  const [f, setF] = useState({
    name: "", phone: "", whatsapp: "", email: "", city: "", state: "SP", type: "Cliente Final",
    source: "WhatsApp", workName: "", workType: "Residencial",
    responsibleId: currentUser.role === "vendedor" ? currentUser.id : (db.users.find(u => u.role === "vendedor")?.id || ""),
    product: "", estimatedValue: "", nextAction: "Ligar", nextContactDate: todayISO(), temperature: "Morno",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setF(prev => ({ ...prev, [k]: v }));
  const canSubmit = f.name.trim() && f.phone.trim() && f.responsibleId && f.nextContactDate && !saving;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setError("");
    try {
      // 1) cliente (reaproveita se já existir um com o mesmo telefone)
      const clientRes = await clientsService.upsertClientByPhone({
        name: f.name, phone: f.phone, whatsapp: f.whatsapp || f.phone, email: f.email, city: f.city, state: f.state, type: f.type,
      });
      if (clientRes.error) { setError(clientRes.error); return; }

      // 2) oportunidade
      const oppRes = await opportunitiesService.createOpportunity({
        client_id: clientRes.data.id,
        source: f.source,
        responsible_id: f.responsibleId,
        entry_date: todayISO(),
        product: f.product,
        estimated_value: Number(f.estimatedValue || 0),
        probability: 20,
        temperature: f.temperature,
        last_contact: todayISO(),
        next_action: f.nextAction,
        next_contact_date: f.nextContactDate,
        notes: "",
        stage: "lead_recebido",
      });
      if (oppRes.error) { setError(oppRes.error); return; }

      // 3) obra vinculada
      await worksService.createWork(oppRes.data.id, {
        name: f.workName, address: "", city: f.city, type: f.workType, hasProject: false, date: "", notes: "",
      });

      // 4) evento inicial no histórico
      await timelineService.addTimelineEvent(oppRes.data.id, {
        userId: currentUser.id, type: "criacao", text: "Lead criado no CRM.",
      });

      // 5) recarrega a oportunidade completa (com relações) e insere no estado local
      const fullRes = await opportunitiesService.getOpportunity(oppRes.data.id);
      if (fullRes.error) { setError(fullRes.error); return; }
      const newOpp = mapOpportunityRow(fullRes.data);

      setDb(prev => ({ ...prev, opportunities: [newOpp, ...prev.opportunities] }));
      onCreated(newOpp);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Novo lead" subtitle="Cadastro rápido — leve menos de 1 minuto" onClose={onClose} width={620}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={handleSubmit} disabled={!canSubmit} icon={Plus}>{saving ? "Salvando..." : "Criar lead"}</Button></>}>
      {error && <div style={{ color: "var(--danger)", fontSize: 12.5, marginBottom: 12 }}>{error}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field label="Nome do cliente" required full><Input autoFocus value={f.name} onChange={e => set("name", e.target.value)} placeholder="Ex: João Silva" /></Field>
        <Field label="Telefone" required><Input value={f.phone} onChange={e => set("phone", e.target.value)} placeholder="(18) 99999-9999" /></Field>
        <Field label="WhatsApp">
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Input value={f.whatsapp} onChange={e => set("whatsapp", e.target.value)} placeholder="Se diferente do telefone" />
            </div>
            <WhatsAppButton phone={f.whatsapp} fallback={f.phone} compact inline />
          </div>
        </Field>
        <Field label="E-mail"><Input value={f.email} onChange={e => set("email", e.target.value)} /></Field>
        <Field label="Cidade"><Input value={f.city} onChange={e => set("city", e.target.value)} /></Field>
        <Field label="Tipo de cliente"><Select value={f.type} onChange={e => set("type", e.target.value)}>{CLIENT_TYPES.map(t => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="Origem do lead"><Select value={f.source} onChange={e => set("source", e.target.value)}>{SOURCES.map(t => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="Nome da obra"><Input value={f.workName} onChange={e => set("workName", e.target.value)} /></Field>
        <Field label="Tipo de obra"><Select value={f.workType} onChange={e => set("workType", e.target.value)}>{WORK_TYPES.map(t => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="Produto/serviço"><Input value={f.product} onChange={e => set("product", e.target.value)} /></Field>
        <Field label="Valor estimado"><Input type="number" value={f.estimatedValue} onChange={e => set("estimatedValue", e.target.value)} placeholder="0" /></Field>
        <Field label="Temperatura"><Select value={f.temperature} onChange={e => set("temperature", e.target.value)}>{Object.keys(TEMP_META).map(t => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="Responsável" required><Select value={f.responsibleId} onChange={e => set("responsibleId", e.target.value)} disabled={currentUser.role === "vendedor"}>{db.users.filter(u => u.role === "vendedor").map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
        <Field label="Próxima ação" required><Select value={f.nextAction} onChange={e => set("nextAction", e.target.value)}>{NEXT_ACTIONS.map(t => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="Data do próximo contato" required><Input type="date" value={f.nextContactDate} onChange={e => set("nextContactDate", e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

/* -------------------------------- SALE MODAL --------------------------------- */
function SaleModal({ opp, onClose, onConfirm }) {
  const [value, setValue] = useState(opp.quoteValue || opp.estimatedValue || "");
  const [date, setDate] = useState(todayISO());
  const [terms, setTerms] = useState("");
  const [notes, setNotes] = useState("");
  const canSubmit = Number(value) > 0 && date;
  return (
    <Modal title="Confirmar venda fechada" subtitle={opp.client.name} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="success" icon={CheckCircle2} disabled={!canSubmit} onClick={() => onConfirm({ value: Number(value), date, paymentTerms: terms, notes })}>Confirmar fechamento</Button></>}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field label="Valor final da venda" required><Input type="number" value={value} onChange={e => setValue(e.target.value)} /></Field>
        <Field label="Data do fechamento" required><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="Condição de pagamento" full><Input value={terms} onChange={e => setTerms(e.target.value)} placeholder="Ex: Entrada + 3x sem juros" /></Field>
        <Field label="Observações" full><TextArea value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

/* -------------------------------- LOSS MODAL ---------------------------------- */
function LossModal({ opp, onClose, onConfirm }) {
  const [reason, setReason] = useState("Preço");
  const [competitor, setCompetitor] = useState("");
  const [value, setValue] = useState(opp.estimatedValue || "");
  const [notes, setNotes] = useState("");
  return (
    <Modal title="Registrar lead perdido" subtitle={opp.client.name} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="danger" icon={X} onClick={() => onConfirm({ reason, competitor, value: Number(value || 0), notes })}>Confirmar perda</Button></>}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field label="Motivo da perda" required><Select value={reason} onChange={e => setReason(e.target.value)}>{LOSS_REASONS.map(r => <option key={r}>{r}</option>)}</Select></Field>
        <Field label="Valor perdido"><Input type="number" value={value} onChange={e => setValue(e.target.value)} /></Field>
        <Field label="Concorrente (se conhecido)" full><Input value={competitor} onChange={e => setCompetitor(e.target.value)} /></Field>
        <Field label="Observações" full><TextArea value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

/* ---------------------------- OPPORTUNITY MODAL -------------------------------- */
function OpportunityModal({ opp, db, setDb, currentUser, onClose, requestStageChange }) {
  const [tab, setTab] = useState("info");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(opp);
  const [newComment, setNewComment] = useState("");
  const [newActivity, setNewActivity] = useState({ type: "Ligação", description: "", result: "", nextAction: "", nextDate: "" });
  const [newQuote, setNewQuote] = useState({ number: "", value: "", status: "Em elaboração", pendingFiles: [] });
  const [uploadingNew, setUploadingNew] = useState(false);
  const [uploadingQuoteId, setUploadingQuoteId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const canAttach = hasPermission(currentUser, "anexar_orcamentos");

  useEffect(() => { setForm(opp); }, [opp.id]);

  const resp = db.users.find(u => u.id === opp.responsibleId);
  const canEdit = currentUser.role !== "vendedor" || opp.responsibleId === currentUser.id;
  const canDelete = hasPermission(currentUser, "delete_records");

  /** Rebusca a oportunidade completa do Supabase e sincroniza no estado local. */
  const refreshOpp = async () => {
    const res = await opportunitiesService.getOpportunity(opp.id);
    if (res.error) { setErrorMsg(res.error); return null; }
    const fresh = mapOpportunityRow(res.data);
    setDb(prev => ({ ...prev, opportunities: prev.opportunities.map(o => o.id === opp.id ? fresh : o) }));
    return fresh;
  };

  const runAction = async (fn) => {
    setBusy(true);
    setErrorMsg("");
    try {
      const res = await fn();
      if (res && res.error) { setErrorMsg(res.error); return false; }
      return true;
    } finally {
      setBusy(false);
    }
  };

  const deleteOpp = async () => {
    if (!window.confirm(`Excluir a oportunidade de "${opp.client.name}"? Ela será movida para a aba Excluídos, independentemente da etapa atual.`)) return;
    const done = await runAction(async () => {
      const res = await opportunitiesService.softDelete(opp.id, currentUser.id);
      if (res.error) return res;
      await timelineService.addTimelineEvent(opp.id, {
        userId: currentUser.id, type: "exclusao", text: `Oportunidade excluída (estava em "${STAGE_MAP[opp.stage].label}").`,
      });
      return { error: null };
    });
    if (done) { await refreshOpp(); onClose(); }
  };

  const saveEdit = async () => {
    const done = await runAction(async () => {
      const clientRes = await clientsService.updateClient(opp.client.id, {
        phone: form.client.phone, whatsapp: form.client.whatsapp, email: form.client.email, city: form.client.city,
      });
      if (clientRes.error) return clientRes;

      const oppRes = await opportunitiesService.updateOpportunity(opp.id, {
        estimated_value: Number(form.estimatedValue || 0),
        probability: Number(form.probability || 0),
        temperature: form.temperature,
        expected_close_date: form.expectedCloseDate || null,
        next_action: form.nextAction,
        next_contact_date: form.nextContactDate || null,
        notes: form.notes,
      });
      if (oppRes.error) return oppRes;

      return timelineService.addTimelineEvent(opp.id, {
        userId: currentUser.id, type: "edicao", text: "Dados da oportunidade atualizados.",
      });
    });
    if (done) { await refreshOpp(); setEditing(false); }
  };

  const addComment = async () => {
    if (!newComment.trim()) return;
    const done = await runAction(() => timelineService.addTimelineEvent(opp.id, {
      userId: currentUser.id, type: "comentario", text: newComment,
    }));
    if (done) { await refreshOpp(); setNewComment(""); }
  };

  const addActivity = async () => {
    if (!newActivity.description.trim()) return;
    const text = `${newActivity.type}: ${newActivity.description}${newActivity.result ? " — Resultado: " + newActivity.result : ""}`;
    const done = await runAction(async () => {
      const evRes = await timelineService.addTimelineEvent(opp.id, { userId: currentUser.id, type: "atividade", text });
      if (evRes.error) return evRes;
      return opportunitiesService.updateOpportunity(opp.id, {
        last_contact: todayISO(),
        next_action: newActivity.nextAction || opp.nextAction,
        next_contact_date: newActivity.nextDate || opp.nextContactDate,
      });
    });
    if (done) { await refreshOpp(); setNewActivity({ type: "Ligação", description: "", result: "", nextAction: "", nextDate: "" }); }
  };

  const addQuote = async () => {
    if (!newQuote.number.trim() || !newQuote.value) return;
    setUploadingNew(true);
    setErrorMsg("");
    try {
      const quoteRes = await quotesService.createQuote(opp.id, {
        number: newQuote.number, value: newQuote.value, status: newQuote.status,
      });
      if (quoteRes.error) { setErrorMsg(quoteRes.error); return; }
      const quote = quoteRes.data;

      let attachedCount = 0;
      for (const file of newQuote.pendingFiles) {
        const attRes = await quotesService.attachPdfToQuote(file, {
          opportunityId: opp.id, quoteId: quote.id, uploadedBy: currentUser.id,
        });
        if (attRes.error) { setErrorMsg(attRes.error); continue; }
        attachedCount += 1;
      }

      await opportunitiesService.updateOpportunity(opp.id, {
        quote_number: quote.number, quote_value: quote.value, quote_date: quote.date,
      });

      const attachNote = attachedCount ? ` — ${attachedCount} anexo(s) em PDF.` : "";
      await timelineService.addTimelineEvent(opp.id, {
        userId: currentUser.id, type: "orcamento",
        text: `Orçamento ${quote.number} (v${quote.version}) — ${fmtCurrency(quote.value)} — ${quote.status}.${attachNote}`,
      });

      await refreshOpp();
      setNewQuote({ number: "", value: "", status: "Em elaboração", pendingFiles: [] });
    } finally {
      setUploadingNew(false);
    }
  };

  const addFilesToNewQuote = (fileList) => {
    const files = Array.from(fileList || []);
    setNewQuote(q => ({ ...q, pendingFiles: [...q.pendingFiles, ...files] }));
  };
  const removeFileFromNewQuote = (idx) => setNewQuote(q => ({ ...q, pendingFiles: q.pendingFiles.filter((_, i) => i !== idx) }));

  const addAttachmentToQuote = async (quoteId, fileList) => {
    const files = Array.from(fileList || []);
    setUploadingQuoteId(quoteId);
    setErrorMsg("");
    try {
      let count = 0;
      for (const file of files) {
        const res = await quotesService.attachPdfToQuote(file, {
          opportunityId: opp.id, quoteId, uploadedBy: currentUser.id,
        });
        if (res.error) { setErrorMsg(res.error); continue; }
        count += 1;
      }
      if (count > 0) {
        await timelineService.addTimelineEvent(opp.id, {
          userId: currentUser.id, type: "anexo", text: `${count} anexo(s) em PDF adicionado(s) ao orçamento.`,
        });
      }
      await refreshOpp();
    } finally {
      setUploadingQuoteId(null);
    }
  };

  const removeAttachmentFromQuote = async (quoteId, attachment) => {
    const done = await runAction(() => quotesService.removeAttachment(attachment));
    if (done) await refreshOpp();
  };

  const openAttachment = async (attachment) => {
    const res = await getSignedUrl(attachment.path);
    if (res.error) { alert("Não foi possível gerar o link do arquivo: " + res.error); return; }
    window.open(res.data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const moveStage = async (stageId) => {
    if (stageId === "venda_fechada" || stageId === "lead_perdido") {
      requestStageChange(opp, stageId);
      onClose();
      return;
    }
    const done = await runAction(async () => {
      const res = await opportunitiesService.moveStage(opp.id, stageId);
      if (res.error) return res;
      return timelineService.addTimelineEvent(opp.id, {
        userId: currentUser.id, type: "etapa", text: `Movido para ${STAGE_MAP[stageId].label}.`,
      });
    });
    if (done) await refreshOpp();
  };

  const currentIdx = STAGES.findIndex(s => s.id === opp.stage);
  const tabs = [
    { id: "info", label: "Informações" },
    { id: "timeline", label: "Histórico" },
    { id: "atividades", label: "Atividades" },
    { id: "orcamentos", label: "Orçamentos" },
  ];

  return (
    <Modal title={opp.client.name} subtitle={`${opp.work.type} · ${opp.client.city}/${opp.client.state} · Responsável: ${resp?.name || "—"}`} onClose={onClose} width={720}>
      {errorMsg && <div style={{ background: "var(--danger-soft)", color: "var(--danger)", borderRadius: 8, padding: "8px 12px", fontSize: 12.5, marginBottom: 14 }}>{errorMsg}</div>}

      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <TempBadge temp={opp.temperature} />
        <Badge>{STAGE_MAP[opp.stage].label}</Badge>
        {opp.stage !== "venda_fechada" && opp.stage !== "lead_perdido" && <FollowupBadge opp={opp} />}
        <div className="wd-mono" style={{ marginLeft: "auto", fontSize: 16, fontWeight: 700, color: "var(--primary)" }}>
          {fmtCurrency(opp.stage === "venda_fechada" && opp.sale ? opp.sale.value : opp.estimatedValue)}
        </div>
      </div>

      {opp.stage !== "venda_fechada" && opp.stage !== "lead_perdido" && (
        <div style={{ display: "flex", gap: 6, marginBottom: 18, flexWrap: "wrap" }}>
          {STAGES.map((s, i) => (
            <Button key={s.id} size="sm" variant={s.id === opp.stage ? "primary" : "outline"}
              onClick={() => moveStage(s.id)} disabled={s.id === opp.stage || busy}>
              {s.label}
            </Button>
          ))}
        </div>
      )}

      {opp.stage === "lead_perdido" && opp.loss && (
        <div style={{ background: "var(--danger-soft)", border: "1px solid #E5C3C3", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 12.5 }}>
          <b>Motivo da perda:</b> {opp.loss.reason} {opp.loss.competitor && <>· Concorrente: {opp.loss.competitor}</>} · Valor perdido: {fmtCurrency(opp.loss.value)}
          {opp.loss.notes && <div style={{ marginTop: 4 }}>{opp.loss.notes}</div>}
        </div>
      )}
      {opp.stage === "venda_fechada" && opp.sale && (
        <div style={{ background: "var(--success-soft)", border: "1px solid #C7E1CF", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 12.5 }}>
          <b>Venda fechada:</b> {fmtCurrency(opp.sale.value)} em {fmtDate(opp.sale.date)} · {opp.sale.paymentTerms}
          {opp.sale.notes && <div style={{ marginTop: 4 }}>{opp.sale.notes}</div>}
        </div>
      )}

      <div style={{ display: "flex", gap: 4, borderBottom: "1px solid var(--line)", marginBottom: 16 }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            background: "none", border: "none", padding: "8px 4px", marginRight: 18, fontSize: 12.5, fontWeight: 600,
            color: tab === t.id ? "var(--primary)" : "var(--ink-faint)", borderBottom: tab === t.id ? "2px solid var(--primary)" : "2px solid transparent"
          }}>{t.label}</button>
        ))}
        {canEdit && tab === "info" && (
          <button onClick={() => setEditing(e => !e)} style={{ marginLeft: "auto", background: "none", border: "none", color: "var(--accent)", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
            <Edit3 size={12} /> {editing ? "Cancelar edição" : "Editar"}
          </button>
        )}
        {canDelete && (
          <button onClick={deleteOpp} disabled={busy} style={{ marginLeft: canEdit && tab === "info" ? 14 : "auto", background: "none", border: "none", color: "var(--danger)", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
            <Trash2 size={12} /> Excluir
          </button>
        )}
      </div>

      {tab === "info" && (
        editing ? (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Telefone"><Input value={form.client.phone} onChange={e => setForm(f => ({ ...f, client: { ...f.client, phone: e.target.value } }))} /></Field>
            <Field label="WhatsApp"><div style={{ display: "flex", gap: 6, alignItems: "center" }}><div style={{ flex: 1, minWidth: 0 }}><Input value={form.client.whatsapp} onChange={e => setForm(f => ({ ...f, client: { ...f.client, whatsapp: e.target.value } }))} /></div><WhatsAppButton phone={form.client.whatsapp} fallback={form.client.phone} compact inline /></div></Field>
            <Field label="E-mail"><Input value={form.client.email} onChange={e => setForm(f => ({ ...f, client: { ...f.client, email: e.target.value } }))} /></Field>
            <Field label="Cidade"><Input value={form.client.city} onChange={e => setForm(f => ({ ...f, client: { ...f.client, city: e.target.value } }))} /></Field>
            <Field label="Valor estimado"><Input type="number" value={form.estimatedValue} onChange={e => setForm(f => ({ ...f, estimatedValue: e.target.value }))} /></Field>
            <Field label="Probabilidade (%)"><Input type="number" value={form.probability} onChange={e => setForm(f => ({ ...f, probability: e.target.value }))} /></Field>
            <Field label="Temperatura"><Select value={form.temperature} onChange={e => setForm(f => ({ ...f, temperature: e.target.value }))}>{Object.keys(TEMP_META).map(t => <option key={t}>{t}</option>)}</Select></Field>
            <Field label="Previsão de fechamento"><Input type="date" value={form.expectedCloseDate} onChange={e => setForm(f => ({ ...f, expectedCloseDate: e.target.value }))} /></Field>
            <Field label="Próxima ação"><Select value={form.nextAction} onChange={e => setForm(f => ({ ...f, nextAction: e.target.value }))}>{NEXT_ACTIONS.map(t => <option key={t}>{t}</option>)}</Select></Field>
            <Field label="Data do próximo contato"><Input type="date" value={form.nextContactDate} onChange={e => setForm(f => ({ ...f, nextContactDate: e.target.value }))} /></Field>
            <Field label="Observações" full><TextArea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></Field>
            <div style={{ gridColumn: "1 / -1" }}><Button onClick={saveEdit} icon={CheckCircle2} disabled={busy}>{busy ? "Salvando..." : "Salvar alterações"}</Button></div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--ink-faint)", textTransform: "uppercase", marginBottom: 8, letterSpacing: "0.03em" }}>Cliente</div>
              <InfoRow icon={Phone} label="Telefone" value={<WhatsAppLink phone={opp.client.phone} />} />
              <InfoRow icon={MessageCircle} label="WhatsApp" value={<WhatsAppLink phone={opp.client.whatsapp || opp.client.phone} />} />
              <InfoRow icon={Mail} label="E-mail" value={opp.client.email || "—"} />
              <InfoRow icon={Building2} label="Tipo" value={opp.client.type} />
              <InfoRow icon={MapPin} label="Origem" value={opp.source} />
              <WhatsAppButton phone={opp.client.whatsapp} fallback={opp.client.phone} />
            </div>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--ink-faint)", textTransform: "uppercase", marginBottom: 8, letterSpacing: "0.03em" }}>Obra</div>
              <InfoRow icon={HardHat} label="Nome" value={opp.work.name || "—"} />
              <InfoRow icon={MapPin} label="Local" value={opp.work.address || "—"} />
              <InfoRow icon={ClipboardList} label="Projeto recebido" value={opp.work.hasProject ? "Sim" : "Não"} />
              <InfoRow icon={Clock} label="Data prevista" value={fmtDate(opp.work.date)} />
            </div>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--ink-faint)", textTransform: "uppercase", marginBottom: 8, letterSpacing: "0.03em" }}>Oportunidade</div>
              <InfoRow icon={DollarSign} label="Produto" value={opp.product || "—"} />
              <InfoRow icon={Percent} label="Probabilidade" value={`${opp.probability}%`} />
              <InfoRow icon={Clock} label="Previsão de fechamento" value={fmtDate(opp.expectedCloseDate)} />
              <InfoRow icon={Clock} label="Entrada" value={fmtDate(opp.entryDate)} />
            </div>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--ink-faint)", textTransform: "uppercase", marginBottom: 8, letterSpacing: "0.03em" }}>Acompanhamento</div>
              <InfoRow icon={Clock} label="Último contato" value={fmtDate(opp.lastContact)} />
              <InfoRow icon={ArrowRight} label="Próxima ação" value={opp.nextAction || "—"} />
              <InfoRow icon={CalendarClock} label="Próximo contato" value={fmtDate(opp.nextContactDate)} />
              {opp.notes && <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 6, background: "var(--surface-2)", padding: 8, borderRadius: 8 }}>{opp.notes}</div>}
            </div>
          </div>
        )
      )}

      {tab === "timeline" && (
        <div>
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <Input value={newComment} onChange={e => setNewComment(e.target.value)} placeholder="Adicionar comentário ao histórico..." onKeyDown={e => e.key === "Enter" && addComment()} />
            <Button size="sm" onClick={addComment} icon={Plus} disabled={busy}>Adicionar</Button>
          </div>
          <div style={{ borderLeft: "2px solid var(--line)", paddingLeft: 16, display: "flex", flexDirection: "column", gap: 14 }}>
            {[...opp.timeline].reverse().map(t => {
              const u = db.users.find(x => x.id === t.userId);
              return (
                <div key={t.id} style={{ position: "relative" }}>
                  <div style={{ position: "absolute", left: -21, top: 3, width: 8, height: 8, borderRadius: "50%", background: "var(--accent)" }} />
                  <div style={{ fontSize: 12, fontWeight: 700 }}>{fmtDate(t.date)} — {u?.name || "Sistema"}</div>
                  <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 2 }}>{t.text}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "atividades" && (
        <div>
          <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: 14, marginBottom: 16 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>Registrar atividade</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <Field label="Tipo"><Select value={newActivity.type} onChange={e => setNewActivity(a => ({ ...a, type: e.target.value }))}>{ACTIVITY_TYPES.map(t => <option key={t}>{t}</option>)}</Select></Field>
              <Field label="Resultado"><Input value={newActivity.result} onChange={e => setNewActivity(a => ({ ...a, result: e.target.value }))} placeholder="Ex: Positivo, sem resposta..." /></Field>
              <Field label="Descrição" full><TextArea value={newActivity.description} onChange={e => setNewActivity(a => ({ ...a, description: e.target.value }))} placeholder="O que foi conversado?" /></Field>
              <Field label="Próxima ação"><Select value={newActivity.nextAction} onChange={e => setNewActivity(a => ({ ...a, nextAction: e.target.value }))}><option value="">Manter atual</option>{NEXT_ACTIONS.map(t => <option key={t}>{t}</option>)}</Select></Field>
              <Field label="Próxima data"><Input type="date" value={newActivity.nextDate} onChange={e => setNewActivity(a => ({ ...a, nextDate: e.target.value }))} /></Field>
            </div>
            <Button size="sm" style={{ marginTop: 10 }} onClick={addActivity} icon={Plus} disabled={busy}>Salvar atividade</Button>
          </div>
          <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>As atividades registradas aparecem no histórico da oportunidade.</div>
        </div>
      )}

      {tab === "orcamentos" && (
        <div>
          <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: 14, marginBottom: 16 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>Novo orçamento / revisão</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <Field label="Número"><Input value={newQuote.number} onChange={e => setNewQuote(q => ({ ...q, number: e.target.value }))} placeholder="OR-0000" /></Field>
              <Field label="Valor"><Input type="number" value={newQuote.value} onChange={e => setNewQuote(q => ({ ...q, value: e.target.value }))} /></Field>
              <Field label="Situação"><Select value={newQuote.status} onChange={e => setNewQuote(q => ({ ...q, status: e.target.value }))}>{QUOTE_STATUS.map(s => <option key={s}>{s}</option>)}</Select></Field>
            </div>

            {canAttach && (
              <div style={{ marginTop: 12 }}>
                <Field label="Anexos em PDF" hint="Máximo de 4MB por arquivo.">
                  <label className="wd-transition" style={{
                    display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 8,
                    border: "1px dashed var(--line-strong)", fontSize: 12.5, fontWeight: 600, color: "var(--ink-soft)", cursor: "pointer"
                  }}>
                    <Upload size={13} /> Selecionar PDF(s)
                    <input type="file" accept="application/pdf" multiple style={{ display: "none" }}
                      onChange={e => { addFilesToNewQuote(e.target.files); e.target.value = ""; }} />
                  </label>
                </Field>
                {newQuote.pendingFiles.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
                    {newQuote.pendingFiles.map((f, idx) => (
                      <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8, padding: "6px 10px" }}>
                        <Paperclip size={12} color="var(--ink-faint)" />
                        <span style={{ fontSize: 12, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
                        <span style={{ fontSize: 11, color: "var(--ink-faint)" }}>{fmtFileSize(f.size)}</span>
                        <button type="button" onClick={() => removeFileFromNewQuote(idx)} style={{ background: "none", border: "none", color: "var(--danger)", display: "flex" }}><X size={13} /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <Button size="sm" style={{ marginTop: 12 }} onClick={addQuote} icon={Plus} disabled={uploadingNew}>
              {uploadingNew ? "Enviando..." : "Adicionar orçamento"}
            </Button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {(opp.quotes || []).length === 0 && <div style={{ fontSize: 12.5, color: "var(--ink-faint)" }}>Nenhum orçamento registrado ainda.</div>}
            {[...(opp.quotes || [])].reverse().map(q => (
              <div key={q.id} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "9px 12px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700 }}>{q.number} <span style={{ color: "var(--ink-faint)", fontWeight: 500 }}>v{q.version}</span></div>
                    <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>{fmtDate(q.date)}</div>
                  </div>
                  <div className="wd-mono" style={{ fontSize: 13, fontWeight: 700 }}>{fmtCurrency(q.value)}</div>
                  <Badge color={q.status === "Aprovado" ? "var(--success)" : q.status === "Recusado" ? "var(--danger)" : "var(--ink-soft)"} bg={q.status === "Aprovado" ? "var(--success-soft)" : q.status === "Recusado" ? "var(--danger-soft)" : "var(--surface-2)"}>{q.status}</Badge>
                </div>

                <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                  {(q.attachments || []).map(a => (
                    <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--surface-2)", borderRadius: 8, padding: "6px 10px" }}>
                      <Paperclip size={12} color="var(--ink-faint)" />
                      <button type="button" onClick={() => openAttachment(a)} style={{ fontSize: 12, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--primary)", fontWeight: 600, background: "none", border: "none", textAlign: "left", padding: 0, cursor: "pointer" }}>{a.name}</button>
                      <span style={{ fontSize: 11, color: "var(--ink-faint)" }}>{fmtFileSize(a.size)}</span>
                      {canAttach && <button type="button" onClick={() => removeAttachmentFromQuote(q.id, a)} style={{ background: "none", border: "none", color: "var(--danger)", display: "flex" }}><Trash2 size={12} /></button>}
                    </div>
                  ))}
                  {canAttach && (
                    <label className="wd-transition" style={{
                      display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 10px", borderRadius: 8,
                      border: "1px dashed var(--line-strong)", fontSize: 11.5, fontWeight: 600, color: "var(--ink-soft)", cursor: "pointer", width: "fit-content"
                    }}>
                      <Upload size={11} /> {uploadingQuoteId === q.id ? "Enviando..." : "Anexar PDF"}
                      <input type="file" accept="application/pdf" multiple style={{ display: "none" }}
                        onChange={e => { addAttachmentToQuote(q.id, e.target.files); e.target.value = ""; }} />
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

function WhatsAppButton({ phone, fallback, compact = false, inline = false }) {
  const normalize = value => {
    let n = String(value ?? "").replace(/\D/g, "");
    if (n.length === 10 || n.length === 11) n = "55" + n;
    return /^55\d{10,11}$/.test(n) ? n : "";
  };
  const number = normalize(phone) || normalize(fallback);
  if (!number) return inline ? <button type="button" disabled title="Informe um número válido com DDD" style={{ padding: "9px 12px", border: 0, borderRadius: 8, background: "#E2E5E3", color: "#8B949C" }}><MessageCircle size={18} /></button> : null;
  return (
    <a title="Abrir WhatsApp" aria-label="Abrir WhatsApp" href={`https://wa.me/${number}`} target="_blank"
      rel="noopener noreferrer" draggable={false}
      onClick={e => e.stopPropagation()}
      onDragStart={e => { e.preventDefault(); e.stopPropagation(); }}
      style={{ display: "flex", alignItems: "center", justifyContent: "center",
        gap: 6, marginTop: inline ? 0 : 10, flexShrink: 0, padding: inline ? "10px 12px" : compact ? "6px 8px" : "9px 12px",
        borderRadius: 8, background: "#128C7E", color: "#fff",
        fontSize: compact ? 12 : 13, fontWeight: 600,
        textDecoration: "none", cursor: "pointer" }}>
      <MessageCircle size={15} />
      {inline ? null : compact ? "WhatsApp" : "Conversar pelo WhatsApp"}
    </a>
  );
}

function WhatsAppLink({ phone }) {
  const raw = String(phone ?? "").trim();
  if (!raw) return "—";
  let number = raw.replace(/\D/g, "");
  if (number.length === 10 || number.length === 11) number = "55" + number;
  if (!/^55\d{10,11}$/.test(number)) return raw;
  return (
    <a href={`https://wa.me/${number}`} target="_blank"
      rel="noopener noreferrer" onClick={e => e.stopPropagation()}
      style={{ color: "#128C7E", textDecoration: "underline", cursor: "pointer", fontWeight: 600 }}>
      {raw}
    </a>
  );
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, fontSize: 12.5 }}>
      <Icon size={13} color="var(--ink-faint)" style={{ flexShrink: 0 }} />
      <span style={{ color: "var(--ink-faint)", minWidth: 100 }}>{label}</span>
      <span style={{ fontWeight: 600 }}>{value}</span>
    </div>
  );
}

/* -------------------------------- AGENDA VIEW --------------------------------- */
function AgendaView({ db, currentUser, search }) {
  const [scope, setScope] = useState(currentUser.role === "vendedor" ? "mine" : "all");
  let list = db.opportunities.filter(o => ACTIVE_STAGE_IDS.includes(o.stage));
  if (scope === "mine") list = list.filter(o => o.responsibleId === currentUser.id);
  if (search.trim()) {
    const q = search.toLowerCase();
    list = list.filter(o => o.client.name.toLowerCase().includes(q) || o.client.phone.includes(q));
  }

  const buckets = { overdue: [], today: [], tomorrow: [], week: [], month: [], later: [], missing: [] };
  list.forEach(o => {
    if (!o.nextContactDate) return buckets.missing.push(o);
    const d = daysDiff(o.nextContactDate);
    if (d < 0) buckets.overdue.push(o);
    else if (d === 0) buckets.today.push(o);
    else if (d === 1) buckets.tomorrow.push(o);
    else if (d <= 7) buckets.week.push(o);
    else if (d <= 30) buckets.month.push(o);
    else buckets.later.push(o);
  });
  Object.values(buckets).forEach(arr => arr.sort((a, b) => (a.nextContactDate || "").localeCompare(b.nextContactDate || "")));

  const sections = [
    { key: "overdue", label: "Atrasados", color: "var(--danger)", bg: "var(--danger-soft)", icon: AlertTriangle },
    { key: "today", label: "Hoje", color: "var(--warn)", bg: "var(--warn-soft)", icon: Clock },
    { key: "tomorrow", label: "Amanhã", color: "var(--info)", bg: "var(--info-soft)", icon: CalendarClock },
    { key: "week", label: "Próximos 7 dias", color: "var(--ink-soft)", bg: "var(--surface-2)", icon: CalendarClock },
    { key: "month", label: "Próximos 30 dias", color: "var(--ink-soft)", bg: "var(--surface-2)", icon: CalendarClock },
    { key: "missing", label: "Sem data definida", color: "var(--danger)", bg: "var(--danger-soft)", icon: AlertTriangle },
  ];

  const [openOppId, setOpenOppId] = useState(null);
  const openOpp = list.find(o => o.id === openOppId) || db.opportunities.find(o => o.id === openOppId);

  return (
    <div>
      {currentUser.role !== "vendedor" && (
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <Button size="sm" variant={scope === "all" ? "primary" : "outline"} onClick={() => setScope("all")}>Toda equipe</Button>
          <Button size="sm" variant={scope === "mine" ? "primary" : "outline"} onClick={() => setScope("mine")}>Minhas</Button>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
        {sections.map(sec => (
          <div key={sec.key} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
            <div style={{ padding: "10px 14px", background: sec.bg, display: "flex", alignItems: "center", gap: 8 }}>
              <sec.icon size={14} color={sec.color} />
              <div style={{ fontWeight: 700, fontSize: 13, color: sec.color }}>{sec.label}</div>
              <span style={{ marginLeft: "auto", fontSize: 11.5, fontWeight: 700, color: sec.color }}>{buckets[sec.key].length}</span>
            </div>
            <div style={{ maxHeight: 340, overflowY: "auto" }} className="wd-scrollbar">
              {buckets[sec.key].length === 0 && <div style={{ padding: 16, fontSize: 12, color: "var(--ink-faint)" }}>Nada por aqui.</div>}
              {buckets[sec.key].map(o => {
                const resp = db.users.find(u => u.id === o.responsibleId);
                return (
                  <button key={o.id} onClick={() => setOpenOppId(o.id)} style={{ width: "100%", textAlign: "left", padding: "10px 14px", borderBottom: "1px solid var(--line)", background: "none", border: "none", borderTop: "1px solid var(--line)" }} className="wd-transition">
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>{o.client.name}</div>
                      <div className="wd-mono" style={{ fontSize: 12, color: "var(--primary)", fontWeight: 700 }}>{fmtCurrency(o.estimatedValue)}</div>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--ink-soft)", marginTop: 3 }}>{o.nextAction} {o.nextContactDate && `· ${fmtDate(o.nextContactDate)}`}</div>
                    {scope === "all" && <div style={{ fontSize: 10.5, color: "var(--ink-faint)", marginTop: 3 }}>{resp?.name}</div>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {openOpp && <ReadOnlyHint />}
    </div>
  );
}
function ReadOnlyHint() { return null; }

/* -------------------------------- DASHBOARD ------------------------------------ */
function DashboardVendor({ db, currentUser, openOpp }) {
  const mine = db.opportunities.filter(
    o => o.responsibleId === currentUser.id
  );

  // mês atual no formato YYYY-MM
  const thisMonth = new Date().toISOString().slice(0, 7);

  // Todas as vendas fechadas deste vendedor
  const closedSales = mine.filter(
    o => o.stage === "venda_fechada" && o.sale
  );

  // Vendas do mês atual
  const salesThisMonth = closedSales.filter(o => {
    const saleDate =
      o.sale?.date ||
      o.sale?.sale_date ||
      o.sale?.saleDate ||
      o.sale?.created_at ||
      o.sale?.createdAt;

    if (!saleDate) return false;

    return String(saleDate).slice(0, 7) === thisMonth;
  });

  // Valor vendido no mês
  const totalSold = salesThisMonth.reduce(
    (total, o) => total + Number(o.sale?.value || 0),
    0
  );

  // Meta mensal
  const meta = Number(currentUser.meta || 100000);

  // Percentual atingido
  const pct =
    meta > 0
      ? Math.min(
          100,
          Math.round((totalSold / meta) * 100)
        )
      : 0;

  // Leads recebidos
  const leadsReceived = mine.length;

  // Leads qualificados
  const qualified = mine.filter(
    o => STAGES.findIndex(s => s.id === o.stage) >= 1
  ).length;

  // Orçamentos apresentados
  const quoted = mine.filter(
    o => STAGES.findIndex(s => s.id === o.stage) >= 2
  ).length;

  // Negociações
  const negotiating = mine.filter(
    o =>
      o.stage === "negociacao" ||
      o.stage === "venda_fechada"
  ).length;

  // Vendas fechadas
  const closed = closedSales.length;

  // Valor total vendido
  const totalSoldAllTime = closedSales.reduce(
    (total, o) => total + Number(o.sale?.value || 0),
    0
  );

  // Ticket médio
  const ticket =
    closed > 0
      ? totalSoldAllTime / closed
      : 0;

  // Taxa de conversão
  const conversion =
    leadsReceived > 0
      ? Math.round((closed / leadsReceived) * 100)
      : 0;

  // Oportunidades ativas
  const active = mine.filter(
    o => ACTIVE_STAGE_IDS.includes(o.stage)
  );

  // Follow-ups atrasados
  const overdue = active.filter(
    o => followupStatus(o) === "overdue"
  );

  // Follow-ups hoje
  const today = active.filter(
    o => followupStatus(o) === "today"
  );

  // Orçamentos sem retorno
  const quotesNoReturn = mine.filter(
    o =>
      o.stage === "orcamento_apresentado" &&
      daysDiff(o.lastContact) !== null &&
      daysDiff(o.lastContact) <= -5
  );

  // Negociações paradas
  const stalledNeg = mine.filter(
    o =>
      o.stage === "negociacao" &&
      daysDiff(o.lastContact) !== null &&
      daysDiff(o.lastContact) <= -3
  );

  return (<div>

      {/* META MENSAL */}
      <div
        style={{
          background: "var(--primary-dark)",
          borderRadius: 14,
          padding: 22,
          color: "#fff",
          marginBottom: 18,
          position: "relative",
          overflow: "hidden"
        }}
      >
        <div
          className="wd-rail"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0
          }}
        />

        <div
          style={{
            fontSize: 12,
            color: "#AAB8BF",
            fontWeight: 600,
            marginBottom: 6
          }}
        >
          MINHA META —{" "}
          {new Date().toLocaleDateString(
            "pt-BR",
            {
              month: "long",
              year: "numeric"
            }
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 10,
            flexWrap: "wrap"
          }}
        >
          <div
            className="wd-display wd-mono"
            style={{
              fontSize: 32,
              fontWeight: 700
            }}
          >
            {fmtCurrency(totalSold)}
          </div>

          <div
            style={{
              fontSize: 15,
              color: "#AAB8BF"
            }}
          >
            / {fmtCurrency(meta)}
          </div>

          <div
            style={{
              marginLeft: "auto",
              fontSize: 22,
              fontWeight: 700,
              color: "var(--accent)"
            }}
          >
            {pct}%
          </div>
        </div>

        {/* BARRA DA META */}
        <div
          style={{
            height: 8,
            background:
              "rgba(255,255,255,0.15)",
            borderRadius: 100,
            marginTop: 12,
            overflow: "hidden"
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${pct}%`,
              background: "var(--accent)",
              borderRadius: 100,
              transition: "width 0.3s ease"
            }}
          />
        </div>
      </div>

      {/* INDICADORES */}
      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 18
        }}
      >
        <StatCard
          label="Leads recebidos"
          value={leadsReceived}
          icon={Users}
        />

        <StatCard
          label="Leads qualificados"
          value={qualified}
          icon={CheckCircle2}
        />

        <StatCard
          label="Orçamentos apresentados"
          value={quoted}
          icon={FileText}
        />

        <StatCard
          label="Negociações"
          value={negotiating}
          icon={Handshake}
        />

        <StatCard
          label="Vendas fechadas"
          value={closed}
          icon={DollarSign}
          accent
        />

        <StatCard
          label="Ticket médio"
          value={fmtCurrency(ticket)}
          icon={Target}
        />

        <StatCard
          label="Taxa de conversão"
          value={`${conversion}%`}
          icon={Percent}
        />
      </div>

      {/* AÇÕES */}
      <div
        className="wd-display"
        style={{
          fontSize: 15,
          fontWeight: 700,
          marginBottom: 10
        }}
      >
        Ações que precisam de você
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(240px,1fr))",
          gap: 12
        }}
      >
        <AlertList
          title="Follow-ups atrasados"
          items={overdue}
          color="var(--danger)"
          bg="var(--danger-soft)"
          openOpp={openOpp}
          db={db}
          empty="Nenhum atraso — parabéns!"
        />

        <AlertList
          title="Follow-ups hoje"
          items={today}
          color="var(--warn)"
          bg="var(--warn-soft)"
          openOpp={openOpp}
          db={db}
          empty="Nada agendado para hoje."
        />

        <AlertList
          title="Orçamentos sem retorno (5+ dias)"
          items={quotesNoReturn}
          color="var(--info)"
          bg="var(--info-soft)"
          openOpp={openOpp}
          db={db}
          empty="Tudo em dia."
        />

        <AlertList
          title="Negociações paradas (3+ dias)"
          items={stalledNeg}
          color="var(--accent)"
          bg="var(--accent-soft)"
          openOpp={openOpp}
          db={db}
          empty="Nenhuma negociação parada."
        />
      </div>
    </div>
  );
}
function AlertList({ title, items, color, bg, openOpp, empty }) {
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
      <div style={{ padding: "10px 14px", background: bg, fontWeight: 700, fontSize: 12.5, color }}>{title} ({items.length})</div>
      <div style={{ maxHeight: 200, overflowY: "auto" }} className="wd-scrollbar">
        {items.length === 0 && <div style={{ padding: 14, fontSize: 12, color: "var(--ink-faint)" }}>{empty}</div>}
        {items.map(o => (
          <button key={o.id} onClick={() => openOpp(o)} style={{ width: "100%", textAlign: "left", padding: "9px 14px", borderTop: "1px solid var(--line)", background: "none", border: "none" }} className="wd-transition">
            <div style={{ fontSize: 12.5, fontWeight: 600 }}>{o.client.name}</div>
            <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>{o.nextAction} · {fmtDate(o.nextContactDate)}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function DashboardManager({ db, openOpp }) {
  const thisMonth = new Date().toISOString().slice(0, 7);
  const sales = db.opportunities.filter(o => o.stage === "venda_fechada" && o.sale);
  const salesThisMonth = sales.filter(o => o.sale.date?.slice(0, 7) === thisMonth);
  const totalSold = salesThisMonth.reduce((s, o) => s + Number(o.sale.value), 0);
  const metaTotal = db.users.filter(u => u.role === "vendedor").reduce((s, u) => s + Number(u.meta || 0), 0);
  const pct = metaTotal > 0 ? Math.min(100, Math.round((totalSold / metaTotal) * 100)) : 0;
  const ticket = sales.length ? sales.reduce((s, o) => s + Number(o.sale.value), 0) / sales.length : 0;

  const pipelineByStage = STAGES.slice(0, 4).map(s => ({
    stage: s.label.replace("Lead ", "").replace("Orçamento ", "Orç. "),
    value: db.opportunities.filter(o => o.stage === s.id).reduce((sum, o) => sum + Number(o.estimatedValue || 0), 0),
  }));
  const activeOpps = db.opportunities.filter(o => ACTIVE_STAGE_IDS.includes(o.stage));
  const pipelineTotal = activeOpps.reduce((s, o) => s + Number(o.estimatedValue || 0), 0);
  const pipelineWeighted = activeOpps.reduce((s, o) => s + Number(o.estimatedValue || 0) * (Number(o.probability || 0) / 100), 0);
  const overdue = activeOpps.filter(o => followupStatus(o) === "overdue");

  return (
    <div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <StatCard label="Vendas do mês" value={fmtCurrency(totalSold)} icon={DollarSign} accent />
        <StatCard label="Meta mensal (equipe)" value={fmtCurrency(metaTotal)} sub={`${pct}% atingido`} icon={Target} />
        <StatCard label="Ticket médio" value={fmtCurrency(ticket)} icon={Percent} />
        <StatCard label="Pipeline total" value={fmtCurrency(pipelineTotal)} icon={LayoutGrid} />
        <StatCard label="Pipeline ponderado" value={fmtCurrency(pipelineWeighted)} icon={TrendingUp} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 14, marginBottom: 18 }}>
        <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 18 }}>
          <div className="wd-display" style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Pipeline por etapa</div>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={pipelineByStage}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
              <XAxis dataKey="stage" tick={{ fontSize: 10.5, fill: "var(--ink-soft)" }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v) => fmtCurrency(v)} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="value" fill="#2E4756" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <AlertList title="Follow-ups atrasados (equipe)" items={overdue} color="var(--danger)" bg="var(--danger-soft)" openOpp={openOpp} empty="Toda equipe em dia." />
      </div>
    </div>
  );
}

/* -------------------------------- CLIENTES VIEW --------------------------------- */
function ClientesView({ db, currentUser, search, openOpp }) {
  let list = db.opportunities;
  if (currentUser.role === "vendedor") list = list.filter(o => o.responsibleId === currentUser.id);
  if (search.trim()) {
    const q = search.toLowerCase();
    list = list.filter(o => o.client.name.toLowerCase().includes(q) || o.client.phone.includes(q) || o.client.city.toLowerCase().includes(q));
  }
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
        <thead>
          <tr style={{ background: "var(--surface-2)", textAlign: "left" }}>
            {["Cliente", "Tipo", "Cidade", "Telefone", "Etapa", "Responsável", "Valor"].map(h => <th key={h} style={{ padding: "10px 14px", fontWeight: 700, color: "var(--ink-soft)", fontSize: 11.5 }}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {list.map(o => {
            const resp = db.users.find(u => u.id === o.responsibleId);
            return (
              <tr key={o.id} onClick={() => openOpp(o)} style={{ borderTop: "1px solid var(--line)", cursor: "pointer" }} className="wd-transition">
                <td style={{ padding: "10px 14px", fontWeight: 600 }}>{o.client.name}</td>
                <td style={{ padding: "10px 14px", color: "var(--ink-soft)" }}>{o.client.type}</td>
                <td style={{ padding: "10px 14px", color: "var(--ink-soft)" }}>{o.client.city}/{o.client.state}</td>
                <td style={{ padding: "10px 14px", color: "var(--ink-soft)" }}><WhatsAppLink phone={o.client.phone} /></td>
                <td style={{ padding: "10px 14px" }}><Badge>{STAGE_MAP[o.stage].label}</Badge></td>
                <td style={{ padding: "10px 14px", color: "var(--ink-soft)" }}>{resp?.name}</td>
                <td className="wd-mono" style={{ padding: "10px 14px", fontWeight: 700 }}>{fmtCurrency(o.stage === "venda_fechada" && o.sale ? o.sale.value : o.estimatedValue)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {list.length === 0 && <div style={{ padding: 30, textAlign: "center", color: "var(--ink-faint)", fontSize: 13 }}>Nenhum cliente encontrado.</div>}
    </div>
  );
}

/* -------------------------------- ORÇAMENTOS / VENDAS VIEWS --------------------------------- */
function OrcamentosView({ db, currentUser, openOpp }) {
  let list = db.opportunities.filter(o => (o.quotes || []).length > 0);
  if (currentUser.role === "vendedor") list = list.filter(o => o.responsibleId === currentUser.id);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {list.map(o => (
        <div key={o.id} onClick={() => openOpp(o)} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 14, cursor: "pointer" }} className="wd-transition">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>{o.client.name}</div>
            <Badge>{STAGE_MAP[o.stage].label}</Badge>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            {o.quotes.map(q => (
              <div key={q.id} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "6px 10px", fontSize: 11.5, display: "flex", alignItems: "center", gap: 6 }}>
                <b>{q.number}</b> v{q.version} · <span className="wd-mono">{fmtCurrency(q.value)}</span> · {q.status}
                {(q.attachments || []).length > 0 && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--ink-faint)" }}>
                    <Paperclip size={10} />{q.attachments.length}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
      {list.length === 0 && <div style={{ padding: 30, textAlign: "center", color: "var(--ink-faint)", background: "var(--surface)", borderRadius: 12, border: "1px solid var(--line)" }}>Nenhum orçamento cadastrado ainda.</div>}
    </div>
  );
}

function VendasView({ db, currentUser, openOpp }) {
  let list = db.opportunities.filter(o => o.stage === "venda_fechada" && o.sale);
  if (currentUser.role === "vendedor") list = list.filter(o => o.responsibleId === currentUser.id);
  const total = list.reduce((s, o) => s + Number(o.sale.value), 0);
  return (
    <div>
      <StatCard label="Total vendido (histórico)" value={fmtCurrency(total)} icon={DollarSign} accent />
      <div style={{ marginTop: 16, background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead><tr style={{ background: "var(--surface-2)", textAlign: "left" }}>{["Cliente", "Data", "Valor", "Condição", "Responsável"].map(h => <th key={h} style={{ padding: "10px 14px", fontSize: 11.5, color: "var(--ink-soft)" }}>{h}</th>)}</tr></thead>
          <tbody>
            {list.map(o => {
              const resp = db.users.find(u => u.id === o.responsibleId);
              return (
                <tr key={o.id} onClick={() => openOpp(o)} style={{ borderTop: "1px solid var(--line)", cursor: "pointer" }}>
                  <td style={{ padding: "10px 14px", fontWeight: 600 }}>{o.client.name}</td>
                  <td style={{ padding: "10px 14px", color: "var(--ink-soft)" }}>{fmtDate(o.sale.date)}</td>
                  <td className="wd-mono" style={{ padding: "10px 14px", fontWeight: 700, color: "var(--success)" }}>{fmtCurrency(o.sale.value)}</td>
                  <td style={{ padding: "10px 14px", color: "var(--ink-soft)" }}>{o.sale.paymentTerms || "—"}</td>
                  <td style={{ padding: "10px 14px", color: "var(--ink-soft)" }}>{resp?.name}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.length === 0 && <div style={{ padding: 30, textAlign: "center", color: "var(--ink-faint)" }}>Nenhuma venda fechada ainda.</div>}
      </div>
    </div>
  );
}

/* -------------------------------- PARCEIROS VIEW --------------------------------- */
function ParceirosView({ db, setDb, currentUser }) {
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({ name: "", company: "", type: "Arquitetos", phone: "", whatsapp: "", email: "", city: "", potential: "Médio" });

  const stats = (partnerId) => {
    const opps = db.opportunities.filter(o => o.partnerId === partnerId);
    return {
      indicated: opps.length,
      quotes: opps.filter(o => (o.quotes || []).length > 0).length,
      sales: opps.filter(o => o.stage === "venda_fechada").length,
      revenue: opps.filter(o => o.stage === "venda_fechada" && o.sale).reduce((s, o) => s + Number(o.sale.value), 0),
    };
  };

  const addPartner = async () => {
    if (!f.name.trim()) return;
    setSaving(true);
    try {
      const res = await partnersService.createPartner({
        name: f.name, company: f.company, type: f.type, phone: f.phone, whatsapp: f.whatsapp,
        email: f.email, city: f.city, potential: f.potential,
        owner_id: currentUser.id, last_contact: todayISO(), next_contact: null,
      });
      if (res.error) { alert("Não foi possível criar o parceiro: " + res.error); return; }
      setDb(prev => ({ ...prev, partners: [mapPartnerRow(res.data), ...prev.partners] }));
      setShowNew(false);
      setF({ name: "", company: "", type: "Arquitetos", phone: "", whatsapp: "", email: "", city: "", potential: "Médio" });
    } finally {
      setSaving(false);
    }
  };

  const canDelete = hasPermission(currentUser, "delete_records");
  const deletePartner = async (p) => {
    if (!window.confirm(`Excluir o parceiro "${p.name}"? Ele será movido para a aba Excluídos.`)) return;
    const res = await partnersService.softDeletePartner(p.id, currentUser.id);
    if (res.error) { alert("Não foi possível excluir: " + res.error); return; }
    setDb(prev => ({ ...prev, partners: prev.partners.map(x => x.id === p.id ? mapPartnerRow(res.data) : x) }));
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>
        <Button size="sm" icon={Plus} onClick={() => setShowNew(true)}>Novo parceiro</Button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px,1fr))", gap: 14 }}>
        {db.partners.map(p => {
          const st = stats(p.id);
          const owner = db.users.find(u => u.id === p.ownerId);
          return (
            <div key={p.id} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{p.name}</div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>{p.company} · {p.type}</div>
                </div>
                <Badge color={p.potential === "Alto" ? "var(--success)" : p.potential === "Médio" ? "var(--warn)" : "var(--ink-soft)"} bg={p.potential === "Alto" ? "var(--success-soft)" : p.potential === "Médio" ? "var(--warn-soft)" : "var(--surface-2)"}>Potencial {p.potential}</Badge>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 5, marginTop: 10, fontSize: 12 }}>
                <InfoRow icon={Phone} label="Telefone" value={<WhatsAppLink phone={p.phone} />} />
                <InfoRow icon={MapPin} label="Cidade" value={p.city || "—"} />
                <InfoRow icon={Users} label="Responsável" value={owner?.name || "—"} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6, marginTop: 12, borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                <MiniStat label="Indicações" value={st.indicated} />
                <MiniStat label="Orçamentos" value={st.quotes} />
                <MiniStat label="Vendas" value={st.sales} />
                <MiniStat label="Faturamento" value={fmtCurrency(st.revenue)} small />
              </div>
              {canDelete && (
                <button type="button" onClick={() => deletePartner(p)} className="wd-transition"
                  style={{ marginTop: 10, background: "none", border: "none", color: "var(--danger)", fontSize: 11.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
                  <Trash2 size={12} /> Excluir parceiro
                </button>
              )}
            </div>
          );
        })}
      </div>
      {showNew && (
        <Modal title="Novo parceiro" onClose={() => setShowNew(false)} footer={<><Button variant="ghost" onClick={() => setShowNew(false)}>Cancelar</Button><Button onClick={addPartner} icon={Plus} disabled={saving}>{saving ? "Salvando..." : "Adicionar"}</Button></>}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Nome" required full><Input value={f.name} onChange={e => setF(x => ({ ...x, name: e.target.value }))} /></Field>
            <Field label="Empresa/Escritório"><Input value={f.company} onChange={e => setF(x => ({ ...x, company: e.target.value }))} /></Field>
            <Field label="Tipo"><Select value={f.type} onChange={e => setF(x => ({ ...x, type: e.target.value }))}>{PARTNER_TYPES.map(t => <option key={t}>{t}</option>)}</Select></Field>
            <Field label="Telefone"><Input value={f.phone} onChange={e => setF(x => ({ ...x, phone: e.target.value }))} /></Field>
            <Field label="WhatsApp"><Input value={f.whatsapp} onChange={e => setF(x => ({ ...x, whatsapp: e.target.value }))} /></Field>
            <Field label="E-mail"><Input value={f.email} onChange={e => setF(x => ({ ...x, email: e.target.value }))} /></Field>
            <Field label="Cidade"><Input value={f.city} onChange={e => setF(x => ({ ...x, city: e.target.value }))} /></Field>
            <Field label="Potencial"><Select value={f.potential} onChange={e => setF(x => ({ ...x, potential: e.target.value }))}><option>Alto</option><option>Médio</option><option>Baixo</option></Select></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
function MiniStat({ label, value, small }) {
  return (
    <div>
      <div style={{ fontSize: small ? 11.5 : 14, fontWeight: 700 }} className={small ? "wd-mono" : ""}>{value}</div>
      <div style={{ fontSize: 9.5, color: "var(--ink-faint)" }}>{label}</div>
    </div>
  );
}

/* -------------------------------- RELATÓRIOS VIEW --------------------------------- */
function RelatoriosView({ db }) {
  const [period, setPeriod] = useState("month");
  const inPeriod = (dateStr) => {
    if (!dateStr) return false;
    const d = daysDiff(dateStr);
    if (period === "today") return d === 0;
    if (period === "week") return d >= -7 && d <= 0;
    if (period === "month") return d >= -30 && d <= 0;
    if (period === "quarter") return d >= -90 && d <= 0;
    if (period === "year") return d >= -365 && d <= 0;
    return true;
  };

  const losses = db.opportunities.filter(o => o.stage === "lead_perdido" && o.loss);
  const lossByReason = LOSS_REASONS.map(r => ({
    reason: r,
    count: losses.filter(o => o.loss.reason === r).length,
    value: losses.filter(o => o.loss.reason === r).reduce((s, o) => s + Number(o.loss.value || 0), 0),
  })).filter(x => x.count > 0);
  const totalLostValue = losses.reduce((s, o) => s + Number(o.loss.value || 0), 0);

  const perf = db.users.filter(u => u.role === "vendedor").map(u => {
    const mine = db.opportunities.filter(o => o.responsibleId === u.id);
    const leads = mine.filter(o => inPeriod(o.entryDate)).length;
    const quotes = mine.filter(o => (o.quotes || []).some(q => inPeriod(q.date))).length;
    const negs = mine.filter(o => o.stage === "negociacao" || (o.stage === "venda_fechada" && inPeriod(o.sale?.date))).length;
    const sales = mine.filter(o => o.stage === "venda_fechada" && o.sale && inPeriod(o.sale.date));
    const value = sales.reduce((s, o) => s + Number(o.sale.value), 0);
    const conv = leads > 0 ? Math.round((sales.length / leads) * 100) : 0;
    return { name: u.name, leads, quotes, negs, sales: sales.length, value, conv };
  });

  const COLORS = ["#B23B3B", "#9C6B3F", "#C99A3D", "#3B6EA5", "#2E4756", "#8B949C", "#3F7D58", "#5B6670", "#C08497", "#7A9E9F"];

  return (
    <div>
      <div className="wd-display" style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Desempenho dos vendedores</div>
      <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
        {[["today", "Hoje"], ["week", "Semana"], ["month", "Mês"], ["quarter", "Trimestre"], ["year", "Ano"]].map(([k, l]) => (
          <Button key={k} size="sm" variant={period === k ? "primary" : "outline"} onClick={() => setPeriod(k)}>{l}</Button>
        ))}
      </div>
      <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden", marginBottom: 24 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead><tr style={{ background: "var(--surface-2)", textAlign: "left" }}>{["Vendedor", "Leads", "Orçamentos", "Negociações", "Vendas", "Valor vendido", "Conversão"].map(h => <th key={h} style={{ padding: "10px 14px", fontSize: 11.5, color: "var(--ink-soft)" }}>{h}</th>)}</tr></thead>
          <tbody>
            {perf.map(p => (
              <tr key={p.name} style={{ borderTop: "1px solid var(--line)" }}>
                <td style={{ padding: "10px 14px", fontWeight: 600 }}>{p.name}</td>
                <td style={{ padding: "10px 14px" }}>{p.leads}</td>
                <td style={{ padding: "10px 14px" }}>{p.quotes}</td>
                <td style={{ padding: "10px 14px" }}>{p.negs}</td>
                <td style={{ padding: "10px 14px" }}>{p.sales}</td>
                <td className="wd-mono" style={{ padding: "10px 14px", fontWeight: 700 }}>{fmtCurrency(p.value)}</td>
                <td style={{ padding: "10px 14px" }}>{p.conv}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="wd-display" style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Relatório de perdas</div>
      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 14 }}>
        <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 18 }}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={lossByReason} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis type="category" dataKey="reason" width={110} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v, n) => n === "value" ? fmtCurrency(v) : v} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                {lossByReason.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 18 }}>
          <StatCard label="Total de leads perdidos" value={losses.length} icon={X} />
          <div style={{ height: 10 }} />
          <StatCard label="Valor total perdido" value={fmtCurrency(totalLostValue)} icon={TrendingDown} />
          <div style={{ marginTop: 14 }}>
            {lossByReason.map((l, i) => (
              <div key={l.reason} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "5px 0", borderBottom: "1px solid var(--line)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: COLORS[i % COLORS.length] }} />{l.reason}</span>
                <span style={{ color: "var(--ink-soft)" }}>{Math.round((l.count / (losses.length || 1)) * 100)}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- EQUIPE VIEW --------------------------------- */
function EquipeView({ db }) {
  const vendedores = db.users.filter(u => u.role === "vendedor");
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px,1fr))", gap: 14 }}>
      {vendedores.map(u => {
        const mine = db.opportunities.filter(o => o.responsibleId === u.id);
        const active = mine.filter(o => ACTIVE_STAGE_IDS.includes(o.stage));
        const overdue = active.filter(o => followupStatus(o) === "overdue").length;
        const sold = mine.filter(o => o.stage === "venda_fechada" && o.sale).reduce((s, o) => s + Number(o.sale.value), 0);
        return (
          <div key={u.id} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Avatar name={u.name} size={38} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{u.name}</div>
                <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>{u.email}</div>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 14 }}>
              <MiniStat label="Oportunidades ativas" value={active.length} />
              <MiniStat label="Vendido (total)" value={fmtCurrency(sold)} small />
              <MiniStat label="Meta mensal" value={fmtCurrency(u.meta || 0)} small />
              <MiniStat label="Atrasados" value={overdue} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------- ACESSO NEGADO --------------------------------- */
function AccessDenied() {
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 32, textAlign: "center" }}>
      <ShieldCheck size={28} color="var(--ink-faint)" style={{ marginBottom: 10 }} />
      <div style={{ fontWeight: 700, fontSize: 14 }}>Acesso restrito</div>
      <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 4 }}>Seu usuário não tem permissão para acessar esta área.</div>
    </div>
  );
}

/* -------------------------------- USUÁRIOS VIEW --------------------------------- */
function UsersView({ db, setDb, currentUser }) {
  const [modalUser, setModalUser] = useState(null);
  const [saving, setSaving] = useState(false);

  const openNew = () => setModalUser({
    id: null, name: "", email: "", password: "", role: "vendedor", meta: 0, active: true,
    permissions: [...DEFAULT_PERMISSIONS_BY_ROLE.vendedor],
  });
  const openEdit = (u) => setModalUser({ ...u, password: "", permissions: [...userPermissions(u)] });

  const saveUser = async (data) => {
    if (!data.name.trim() || !data.email.trim()) { alert("Preencha nome e e-mail."); return; }
    setSaving(true);
    try {
      if (data.id) {
        const res = await profilesService.updateProfile(data.id, {
          name: data.name, email: data.email, role: data.role, meta: Number(data.meta || 0),
          active: data.active, permissions: data.permissions,
        });
        if (res.error) { alert("Não foi possível salvar: " + res.error); return; }
        setDb(prev => ({ ...prev, users: prev.users.map(u => u.id === data.id ? mapProfileRow(res.data) : u) }));
      } else {
        if (!data.password.trim()) { alert("Informe uma senha para o novo usuário."); return; }
        const res = await profilesService.createUserViaEdgeFunction({
          name: data.name, email: data.email, password: data.password, role: data.role,
          meta: Number(data.meta || 0), permissions: data.permissions,
        });
        if (res.error) { alert("Não foi possível criar o usuário: " + res.error); return; }
        const created = res.data?.data || res.data; // formato de retorno da Edge Function
        setDb(prev => ({ ...prev, users: [...prev.users, mapProfileRow(created)] }));
      }
      setModalUser(null);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u) => {
    if (u.id === currentUser.id) { alert("Você não pode desativar seu próprio usuário."); return; }
    const activeAdmins = db.users.filter(x => x.role === "admin" && x.active !== false);
    if (u.role === "admin" && u.active !== false && activeAdmins.length <= 1) { alert("É necessário manter ao menos um administrador ativo."); return; }
    const res = await profilesService.setActive(u.id, u.active === false ? true : false);
    if (res.error) { alert("Não foi possível atualizar: " + res.error); return; }
    setDb(prev => ({ ...prev, users: prev.users.map(x => x.id === u.id ? mapProfileRow(res.data) : x) }));
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>{db.users.length} usuário(s) cadastrado(s)</div>
        <Button icon={Plus} onClick={openNew}>Novo usuário</Button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {db.users.map(u => (
          <div key={u.id} style={{
            background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 14,
            display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", opacity: u.active === false ? 0.55 : 1
          }}>
            <Avatar name={u.name} size={36} />
            <div style={{ flex: 1, minWidth: 180 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{u.name}</div>
                <Badge>{ROLE_LABEL[u.role]}</Badge>
                {u.active === false && <Badge color="var(--danger)" bg="var(--danger-soft)">Inativo</Badge>}
                {u.id === currentUser.id && <Badge color="var(--accent)" bg="var(--accent-soft)">Você</Badge>}
              </div>
              <div style={{ fontSize: 11.5, color: "var(--ink-soft)", marginTop: 2 }}>{u.email}</div>
              <div style={{ fontSize: 11, color: "var(--ink-faint)", marginTop: 2, display: "flex", alignItems: "center", gap: 4 }}>
                <KeyRound size={11} /> {userPermissions(u).length} de {PERMISSIONS.length} permissões concedidas
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Button size="sm" variant="outline" icon={Edit3} onClick={() => openEdit(u)}>Editar</Button>
              <Button size="sm" variant="outline" onClick={() => toggleActive(u)}>{u.active === false ? "Ativar" : "Desativar"}</Button>
            </div>
          </div>
        ))}
      </div>

      {modalUser && <UserFormModal user={modalUser} onClose={() => setModalUser(null)} onSave={saveUser} saving={saving} />}
    </div>
  );
}

function UserFormModal({ user, onClose, onSave, saving }) {
  const [form, setForm] = useState(user);
  const isNew = !user.id;

  const setRole = (role) => setForm(f => ({ ...f, role, permissions: [...(DEFAULT_PERMISSIONS_BY_ROLE[role] || [])] }));
  const togglePerm = (key) => setForm(f => ({
    ...f, permissions: f.permissions.includes(key) ? f.permissions.filter(p => p !== key) : [...f.permissions, key]
  }));
  const toggleAll = (checked) => setForm(f => ({ ...f, permissions: checked ? [...ALL_PERMISSION_KEYS] : [] }));

  return (
    <Modal
      title={isNew ? "Novo usuário" : "Editar usuário"}
      subtitle="Cadastro de login e controle de permissões de acesso"
      onClose={onClose} width={640}
      footer={<>
        <Button variant="outline" onClick={onClose}>Cancelar</Button>
        <Button onClick={() => onSave(form)} icon={CheckCircle2} disabled={saving}>{saving ? "Salvando..." : "Salvar usuário"}</Button>
      </>}
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18 }}>
        <Field label="Nome completo" required><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></Field>
        <Field label="E-mail (login)" required><Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} disabled={!isNew} /></Field>
        {isNew && (
          <Field label="Senha" required hint="Usada para o primeiro acesso ao CRM."><Input value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} /></Field>
        )}
        <Field label="Cargo" required>
          <Select value={form.role} onChange={e => setRole(e.target.value)}>
            <option value="admin">Administrador</option>
            <option value="supervisor">Supervisor</option>
            <option value="vendedor">Vendedor</option>
          </Select>
        </Field>
        {form.role === "vendedor" && (
          <Field label="Meta mensal (R$)"><Input type="number" value={form.meta || 0} onChange={e => setForm(f => ({ ...f, meta: Number(e.target.value) }))} /></Field>
        )}
        <Field label="Status">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 9 }}>
            <input type="checkbox" checked={form.active !== false} onChange={e => setForm(f => ({ ...f, active: e.target.checked }))} id="active-chk" />
            <label htmlFor="active-chk" style={{ fontSize: 12.5 }}>Usuário ativo (pode fazer login)</label>
          </div>
        </Field>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--ink-faint)", textTransform: "uppercase", letterSpacing: "0.03em" }}>Permissões de acesso</div>
        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" onClick={() => toggleAll(true)} style={{ background: "none", border: "none", color: "var(--accent)", fontSize: 11.5, fontWeight: 600 }}>Marcar todas</button>
          <button type="button" onClick={() => toggleAll(false)} style={{ background: "none", border: "none", color: "var(--ink-faint)", fontSize: 11.5, fontWeight: 600 }}>Limpar</button>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {PERMISSIONS.map(p => (
          <label key={p.key} style={{
            display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, background: "var(--surface-2)",
            padding: "8px 10px", borderRadius: 8, border: "1px solid var(--line)", cursor: "pointer"
          }}>
            <input type="checkbox" checked={form.permissions.includes(p.key)} onChange={() => togglePerm(p.key)} />
            {p.label}
          </label>
        ))}
      </div>
    </Modal>
  );
}

/* -------------------------------- EXCLUÍDOS VIEW --------------------------------- */
function ExcluidosView({ db, setDb, currentUser }) {
  const deletedOpps = db.opportunities.filter(o => o.deleted);
  const deletedPartners = (db.partners || []).filter(p => p.deleted);

  const restoreOpp = async (opp) => {
    const res = await opportunitiesService.restore(opp.id);
    if (res.error) { alert("Não foi possível restaurar: " + res.error); return; }
    await timelineService.addTimelineEvent(opp.id, { userId: currentUser.id, type: "restauracao", text: "Oportunidade restaurada." });
    const fresh = await opportunitiesService.getOpportunity(opp.id);
    if (!fresh.error) setDb(prev => ({ ...prev, opportunities: prev.opportunities.map(o => o.id === opp.id ? mapOpportunityRow(fresh.data) : o) }));
  };
  const purgeOpp = async (opp) => {
    if (!window.confirm(`Excluir definitivamente a oportunidade de "${opp.client.name}"? Essa ação não pode ser desfeita.`)) return;
    const res = await opportunitiesService.hardDelete(opp.id);
    if (res.error) { alert("Não foi possível excluir definitivamente: " + res.error); return; }
    setDb(prev => ({ ...prev, opportunities: prev.opportunities.filter(o => o.id !== opp.id) }));
  };

  const restorePartner = async (p) => {
    const res = await partnersService.restorePartner(p.id);
    if (res.error) { alert("Não foi possível restaurar: " + res.error); return; }
    setDb(prev => ({ ...prev, partners: prev.partners.map(x => x.id === p.id ? mapPartnerRow(res.data) : x) }));
  };
  const purgePartner = async (p) => {
    if (!window.confirm(`Excluir definitivamente o parceiro "${p.name}"? Essa ação não pode ser desfeita.`)) return;
    const res = await partnersService.hardDeletePartner(p.id);
    if (res.error) { alert("Não foi possível excluir definitivamente: " + res.error); return; }
    setDb(prev => ({ ...prev, partners: prev.partners.filter(x => x.id !== p.id) }));
  };

  return (
    <div>
      <div className="wd-display" style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Oportunidades excluídas ({deletedOpps.length})</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 26 }}>
        {deletedOpps.length === 0 && <div style={{ padding: 20, textAlign: "center", color: "var(--ink-faint)", background: "var(--surface)", borderRadius: 12, border: "1px solid var(--line)", fontSize: 12.5 }}>Nenhuma oportunidade excluída.</div>}
        {deletedOpps.map(o => {
          const by = db.users.find(u => u.id === o.deletedById);
          return (
            <div key={o.id} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, padding: 12, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{o.client.name}</div>
                  <Badge>{STAGE_MAP[o.stage]?.label || o.stage}</Badge>
                </div>
                <div style={{ fontSize: 11, color: "var(--ink-faint)", marginTop: 3 }}>
                  Excluído {fmtDateTime(o.deletedAt)}{by ? ` por ${by.name}` : ""}
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => restoreOpp(o)}>Restaurar</Button>
              <Button size="sm" variant="danger" icon={Trash2} onClick={() => purgeOpp(o)}>Excluir definitivamente</Button>
            </div>
          );
        })}
      </div>

      <div className="wd-display" style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>Parceiros excluídos ({deletedPartners.length})</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {deletedPartners.length === 0 && <div style={{ padding: 20, textAlign: "center", color: "var(--ink-faint)", background: "var(--surface)", borderRadius: 12, border: "1px solid var(--line)", fontSize: 12.5 }}>Nenhum parceiro excluído.</div>}
        {deletedPartners.map(p => {
          const by = db.users.find(u => u.id === p.deletedById);
          return (
            <div key={p.id} style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, padding: 12, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{p.name}</div>
                <div style={{ fontSize: 11, color: "var(--ink-faint)", marginTop: 3 }}>
                  Excluído {fmtDateTime(p.deletedAt)}{by ? ` por ${by.name}` : ""}
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => restorePartner(p)}>Restaurar</Button>
              <Button size="sm" variant="danger" icon={Trash2} onClick={() => purgePartner(p)}>Excluir definitivamente</Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
/* -------------------------------- CONFIGURAÇÕES VIEW --------------------------------- */
function ConfiguracoesView({ db, setDb }) {
  const [metas, setMetas] = useState(Object.fromEntries(db.users.filter(u => u.role === "vendedor").map(u => [u.id, u.meta || 0])));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const vendedores = db.users.filter(u => u.role === "vendedor");
      const results = await Promise.all(vendedores.map(u => profilesService.updateMeta(u.id, metas[u.id])));
      const firstError = results.find(r => r.error);
      if (firstError) { alert("Não foi possível salvar todas as metas: " + firstError.error); }
      setDb(prev => ({
        ...prev,
        users: prev.users.map(u => {
          const idx = vendedores.findIndex(v => v.id === u.id);
          return idx >= 0 && results[idx].data ? mapProfileRow(results[idx].data) : u;
        }),
      }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 560 }}>
      <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 20, marginBottom: 16 }}>
        <div className="wd-display" style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 14 }}>Metas mensais por vendedor</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {db.users.filter(u => u.role === "vendedor").map(u => (
            <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{u.name}</div>
              <Input type="number" value={metas[u.id]} onChange={e => setMetas(m => ({ ...m, [u.id]: e.target.value }))} style={{ width: 160 }} />
            </div>
          ))}
        </div>
        <Button style={{ marginTop: 16 }} onClick={save} icon={CheckCircle2} disabled={saving}>{saving ? "Salvando..." : "Salvar metas"}</Button>
      </div>
      <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 20 }}>
        <div className="wd-display" style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 8 }}>Alertas de oportunidades paradas</div>
        <p style={{ fontSize: 12.5, color: "var(--ink-soft)", lineHeight: 1.6 }}>
          Orçamento sem contato: alerta a partir de <b>5 dias</b>.<br />
          Negociação sem contato: alerta a partir de <b>3 dias</b>.
        </p>
        <div style={{ fontSize: 11.5, color: "var(--ink-faint)", marginTop: 8 }}>Prazos configuráveis em uma próxima versão.</div>
      </div>
    </div>
  );
}

/* ------------------------------------ APP ---------------------------------------- */
export default function App() {
  const [db, setDb] = useState({ users: [], opportunities: [], partners: [] });
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [view, setView] = useState("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [activeOpp, setActiveOpp] = useState(null);
  const [pendingStage, setPendingStage] = useState(null); // { opp, target }
  const [loadError, setLoadError] = useState("");

  /** Carrega tudo que o CRM precisa do Supabase de uma vez. */
  const loadAllData = useCallback(async () => {
    setLoadError("");
    const [profilesRes, oppsRes, partnersRes] = await Promise.all([
      profilesService.listProfiles(),
      opportunitiesService.listOpportunities(),
      partnersService.listPartners(),
    ]);
    if (profilesRes.error || oppsRes.error || partnersRes.error) {
      setLoadError(profilesRes.error || oppsRes.error || partnersRes.error);
      return;
    }
    setDb({
      users: profilesRes.data.map(mapProfileRow),
      opportunities: oppsRes.data.map(mapOpportunityRow),
      partners: partnersRes.data.map(mapPartnerRow),
    });
  }, []);

  // Boot: verifica sessão existente (refresh de página mantém login)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data } = await authService.getSession();
      const session = data?.session;
      if (session?.user && mounted) {
        const { data: profileRow } = await profilesService.getProfileById(session.user.id);
        if (profileRow && mounted) setCurrentUser(mapProfileRow(profileRow));
      }
      if (mounted) setLoading(false);
    })();

    const subscription = authService.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setCurrentUser(null);
        setDb({ users: [], opportunities: [], partners: [] });
      }
    });
    return () => { mounted = false; subscription?.unsubscribe(); };
  }, []);

  // Depois de autenticado, carrega os dados do CRM
  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);
    loadAllData().finally(() => setLoading(false));
  }, [currentUser, loadAllData]);

  // Realtime: mudanças feitas por outro usuário em `opportunities` refletem aqui.
  useEffect(() => {
    if (!currentUser) return;
    const channel = supabase
      .channel("opportunities-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "opportunities" }, async (payload) => {
        const id = payload.new?.id || payload.old?.id;
        if (!id) return;
        if (payload.eventType === "DELETE") {
          setDb(prev => ({ ...prev, opportunities: prev.opportunities.filter(o => o.id !== id) }));
          return;
        }
        const fresh = await opportunitiesService.getOpportunity(id);
        if (!fresh.error) {
          setDb(prev => {
            const exists = prev.opportunities.some(o => o.id === id);
            const mapped = mapOpportunityRow(fresh.data);
            return {
              ...prev,
              opportunities: exists
                ? prev.opportunities.map(o => o.id === id ? mapped : o)
                : [mapped, ...prev.opportunities],
            };
          });
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [currentUser]);

  const openOpp = useCallback((opp) => setActiveOpp(opp), []);
  useEffect(() => {
    if (activeOpp && db) {
      const fresh = db.opportunities.find(o => o.id === activeOpp.id);
      if (!fresh || fresh.deleted) { setActiveOpp(null); return; }
      if (fresh !== activeOpp) setActiveOpp(fresh);
    }
  }, [db]);

  const requestStageChange = (opp, target) => setPendingStage({ opp, target });

  const visibleDb = useMemo(() => {
    if (!db) return db;
    return { ...db, opportunities: db.opportunities.filter(o => !o.deleted), partners: (db.partners || []).filter(p => !p.deleted) };
  }, [db]);

  const notifications = useMemo(() => {
    if (!visibleDb || !currentUser) return [];
    const mine = currentUser.role === "vendedor" ? visibleDb.opportunities.filter(o => o.responsibleId === currentUser.id) : visibleDb.opportunities;
    const active = mine.filter(o => ACTIVE_STAGE_IDS.includes(o.stage));
    const list = [];
    const overdue = active.filter(o => followupStatus(o) === "overdue").length;
    const today = active.filter(o => followupStatus(o) === "today").length;
    if (overdue > 0) list.push({ text: `Você possui ${overdue} follow-up${overdue > 1 ? "s" : ""} atrasado${overdue > 1 ? "s" : ""}.`, tone: "danger" });
    if (today > 0) list.push({ text: `Você possui ${today} contato${today > 1 ? "s" : ""} programado${today > 1 ? "s" : ""} para hoje.`, tone: "warn" });
    active.filter(o => daysDiff(o.lastContact) !== null && daysDiff(o.lastContact) <= -7).slice(0, 3).forEach(o => {
      list.push({ text: `Oportunidade ${o.client.name} está sem movimentação há ${Math.abs(daysDiff(o.lastContact))} dias.`, tone: "info" });
    });
    active.filter(o => o.stage === "negociacao" && Number(o.estimatedValue) >= 50000).slice(0, 2).forEach(o => {
      list.push({ text: `Negociação de ${fmtCurrency(o.estimatedValue)} (${o.client.name}) precisa de acompanhamento.`, tone: "info" });
    });
    return list;
  }, [visibleDb, currentUser]);

  const handleLogout = async () => {
    await authService.signOut();
    setCurrentUser(null);
    setView("dashboard");
  };

  const confirmSale = async (sale) => {
    const res = await opportunitiesService.closeAsSale({
      opportunityId: pendingStage.opp.id, value: sale.value, date: sale.date,
      paymentTerms: sale.paymentTerms, notes: sale.notes, userId: currentUser.id,
    });
    if (res.error) { alert("Não foi possível fechar a venda: " + res.error); return; }
    const fresh = await opportunitiesService.getOpportunity(pendingStage.opp.id);
    if (!fresh.error) {
      setDb(prev => ({ ...prev, opportunities: prev.opportunities.map(o => o.id === pendingStage.opp.id ? mapOpportunityRow(fresh.data) : o) }));
    }
    setPendingStage(null);
  };

  const confirmLoss = async (loss) => {
    const res = await opportunitiesService.closeAsLoss({
      opportunityId: pendingStage.opp.id, reason: loss.reason, competitor: loss.competitor,
      value: loss.value, notes: loss.notes, userId: currentUser.id,
    });
    if (res.error) { alert("Não foi possível registrar a perda: " + res.error); return; }
    const fresh = await opportunitiesService.getOpportunity(pendingStage.opp.id);
    if (!fresh.error) {
      setDb(prev => ({ ...prev, opportunities: prev.opportunities.map(o => o.id === pendingStage.opp.id ? mapOpportunityRow(fresh.data) : o) }));
    }
    setPendingStage(null);
  };

  if (loading) {
    return (
      <div className="wd-root" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <GlobalStyle />
        <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>Carregando CRM Windoor...</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="wd-root">
        <GlobalStyle />
        <LoginScreen onAuthenticated={setCurrentUser} />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="wd-root" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <GlobalStyle />
        <div style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, padding: 28, maxWidth: 460, textAlign: "center" }}>
          <AlertTriangle size={26} color="var(--danger)" style={{ marginBottom: 10 }} />
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Não foi possível carregar os dados</div>
          <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginBottom: 16 }}>{loadError}</div>
          <Button onClick={() => { setLoading(true); loadAllData().finally(() => setLoading(false)); }}>Tentar novamente</Button>
        </div>
      </div>
    );
  }

  const titles = {
    dashboard: ["Dashboard", `Olá, ${currentUser.name.split(" ")[0]} — aqui está seu resumo do dia`],
    pipeline: ["CRM / Pipeline", "Arraste os cartões entre as etapas do funil"],
    agenda: ["Minha Agenda", "Quem você precisa contatar hoje"],
    clientes: ["Clientes", "Todos os leads e clientes cadastrados"],
    parceiros: ["Parceiros", "Arquitetos, engenheiros, construtoras e incorporadoras"],
    orcamentos: ["Orçamentos", "Todos os orçamentos enviados"],
    vendas: ["Vendas", "Histórico de vendas fechadas"],
    relatorios: ["Relatórios", "Desempenho comercial e perdas"],
    equipe: ["Equipe", "Desempenho individual dos vendedores"],
    usuarios: ["Usuários", "Cadastro de login, cargos e permissões de acesso"],
    excluidos: ["Excluídos", "Registros excluídos — restaure ou remova definitivamente"],
    configuracoes: ["Configurações", "Metas e parâmetros do sistema"],
  };
  const [title, subtitle] = titles[view] || ["Windoor CRM", ""];

  return (
    <div className="wd-root" style={{ display: "flex" }}>
      <GlobalStyle />
      <Sidebar user={currentUser} view={view} setView={setView} collapsed={collapsed} setCollapsed={setCollapsed} onLogout={handleLogout} />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Topbar title={title} subtitle={subtitle} search={search} setSearch={setSearch} notifications={notifications} />
        <div style={{ padding: 24, flex: 1 }}>
          {view === "dashboard" && (currentUser.role === "vendedor"
            ? <DashboardVendor db={visibleDb} currentUser={currentUser} openOpp={openOpp} />
            : <DashboardManager db={visibleDb} openOpp={openOpp} />)}
          {view === "pipeline" && <PipelineView db={visibleDb} setDb={setDb} currentUser={currentUser} search={search} openOpp={openOpp} requestStageChange={requestStageChange} />}
          {view === "agenda" && <AgendaView db={visibleDb} currentUser={currentUser} search={search} />}
          {view === "clientes" && <ClientesView db={visibleDb} currentUser={currentUser} search={search} openOpp={openOpp} />}
          {view === "parceiros" && <ParceirosView db={visibleDb} setDb={setDb} currentUser={currentUser} />}
          {view === "orcamentos" && <OrcamentosView db={visibleDb} currentUser={currentUser} openOpp={openOpp} />}
          {view === "vendas" && <VendasView db={visibleDb} currentUser={currentUser} openOpp={openOpp} />}
          {view === "relatorios" && <RelatoriosView db={visibleDb} />}
          {view === "equipe" && <EquipeView db={visibleDb} />}
          {view === "usuarios" && (hasPermission(currentUser, "manage_users")
            ? <UsersView db={db} setDb={setDb} currentUser={currentUser} />
            : <AccessDenied />)}
          {view === "excluidos" && (hasPermission(currentUser, "delete_records")
            ? <ExcluidosView db={db} setDb={setDb} currentUser={currentUser} />
            : <AccessDenied />)}
          {view === "configuracoes" && (hasPermission(currentUser, "manage_settings")
            ? <ConfiguracoesView db={db} setDb={setDb} />
            : <AccessDenied />)}
        </div>
      </div>

      {activeOpp && (
        <OpportunityModal opp={activeOpp} db={db} setDb={setDb} currentUser={currentUser} onClose={() => setActiveOpp(null)} requestStageChange={requestStageChange} />
      )}

      {pendingStage && pendingStage.target === "venda_fechada" && (
        <SaleModal opp={pendingStage.opp} onClose={() => setPendingStage(null)} onConfirm={confirmSale} />
      )}
      {pendingStage && pendingStage.target === "lead_perdido" && (
        <LossModal opp={pendingStage.opp} onClose={() => setPendingStage(null)} onConfirm={confirmLoss} />
      )}
    </div>
  );
}
