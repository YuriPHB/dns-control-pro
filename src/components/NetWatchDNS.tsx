import { useState, useEffect, useCallback } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardFooter, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Toaster } from "@/components/ui/toaster";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Shield,
  Users,
  Monitor,
  Settings,
  Clock,
  CheckCircle,
  X,
  TrendingUp,
  BarChart2,
  Download,
  Plus,
  Copy,
  Trash2,
  Activity,
  Globe,
  Zap,
  Bell,
  Search,
  MoreVertical,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Wifi,
  Terminal,
  Gauge,
  Database,
  Key,
  AlertTriangle,
  Check,
  UserShield,
  UserCheck,
  UserX,
  ClipboardList,
  Network,
  HardDrive,
  Cpu,
  MemoryStick,
  RefreshCw,
  Play,
  Stop,
  Save,
  FileText,
  ShieldCheck,
  Banknote,
  Bitcoin,
  QrCode,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Filter,
  History,
  ShieldAlert,
  Layers,
  Command,
  Stethoscope,
  Bug,
  Rocket,
  Flame,
  Thermometer,
  Waves,
  Server,
  ShieldOff,
  UserCog,
  Audit,
  Fingerprint,
  ScanLine,
  Link2,
  Unlink2,
  Loader2,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
  BarChart,
  Bar,
} from "recharts";

// ============================================
// TYPES
// ============================================

interface DNSUser {
  id: string;
  name: string;
  email: string;
  link: string;
  macAddresses: string[];
  isActive: boolean;
  role: "admin" | "operator" | "viewer";
  domainsBlocked: string[];
  lastSeen: string;
  traffic: number;
  devices: number;
  createdAt: string;
}

interface DomainEntry {
  id: string;
  domain: string;
  category: string;
  isBlocked: boolean;
  requests: number;
  priority?: number;
}

interface TrafficPoint {
  time: string;
  value: number;
  blocked: number;
}

interface MACEntry {
  id: string;
  mac: string;
  ip: string;
  hostname: string;
  vendor: string;
  userId?: string;
  userName?: string;
  isManaged: boolean;
  lastSeen: string;
  interface: string;
}

interface AuditLog {
  id: string;
  timestamp: string;
  user: string;
  userRole: string;
  action: string;
  target: string;
  details: string;
  ip: string;
  success: boolean;
}

interface BankBypassEntry {
  id: string;
  name: string;
  domains: string[];
  isActive: boolean;
  priority: number;
}

interface DiagnosticResult {
  test: string;
  status: "pass" | "fail" | "warning" | "running";
  latency?: number;
  details: string;
  timestamp: string;
}

interface LoadTestConfig {
  duration: number;
  concurrentUsers: number;
  requestsPerSecond: number;
  targetDomains: string[];
}

interface LoadTestResult {
  id: string;
  config: LoadTestConfig;
  startTime: string;
  endTime?: string;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  avgLatency: number;
  maxLatency: number;
  minLatency: number;
  throughput: number;
  errors: string[];
  status: "running" | "completed" | "failed";
}

// ============================================
// CONSTANTS & INITIAL DATA
// ============================================

const ROLE_LABELS = {
  admin: { label: "Administrador", color: "bg-purple-500/20 text-purple-400 border-purple-500/30", icon: UserShield },
  operator: { label: "Operador", color: "bg-blue-500/20 text-blue-400 border-blue-500/30", icon: UserCheck },
  viewer: { label: "Visualizador", color: "bg-slate-500/20 text-slate-400 border-slate-500/30", icon: UserX },
};

const ROLE_PERMISSIONS = {
  admin: ["create_user", "delete_user", "manage_roles", "manage_domains", "manage_mac", "view_audit", "manage_banks", "run_diagnostics", "run_load_test", "export_data", "manage_settings"],
  operator: ["manage_domains", "manage_mac", "view_audit", "run_diagnostics", "export_data"],
  viewer: ["view_audit", "export_data"],
};

const initialUsers: DNSUser[] = [
  {
    id: "1",
    name: "Alex Rivera",
    email: "alex@netwatch.local",
    link: "dns://alex-4f8a2b",
    macAddresses: ["00:1A:2B:3C:4D:5E", "00:1A:2B:3C:4D:5F"],
    isActive: true,
    role: "admin",
    domainsBlocked: ["social.media", "gaming.net", "streaming.tv"],
    lastSeen: "2 min ago",
    traffic: 245,
    devices: 3,
    createdAt: "2024-01-15",
  },
  {
    id: "2",
    name: "Maria Santos",
    email: "maria@netwatch.local",
    link: "dns://maria-9c3d1e",
    macAddresses: ["00:1B:2C:3D:4E:5F"],
    isActive: true,
    role: "operator",
    domainsBlocked: ["ads.tracking", "analytics.net"],
    lastSeen: "15 min ago",
    traffic: 128,
    devices: 2,
    createdAt: "2024-02-20",
  },
  {
    id: "3",
    name: "João Pedro",
    email: "joao@netwatch.local",
    link: "dns://joao-7b2f4a",
    macAddresses: ["00:1C:2D:3E:4F:60"],
    isActive: false,
    role: "viewer",
    domainsBlocked: ["tracking.com"],
    lastSeen: "45 min ago",
    traffic: 89,
    devices: 1,
    createdAt: "2024-03-10",
  },
];

const initialDomains: DomainEntry[] = [
  { id: "d1", domain: "social.media", category: "Social", isBlocked: true, requests: 1240, priority: 10 },
  { id: "d2", domain: "gaming.net", category: "Gaming", isBlocked: true, requests: 856, priority: 10 },
  { id: "d3", domain: "streaming.tv", category: "Streaming", isBlocked: false, requests: 432, priority: 5 },
  { id: "d4", domain: "ads.tracking", category: "Ads", isBlocked: true, requests: 2340, priority: 20 },
  { id: "d5", domain: "analytics.net", category: "Analytics", isBlocked: false, requests: 189, priority: 5 },
  { id: "d6", domain: "tracking.com", category: "Tracking", isBlocked: true, requests: 967, priority: 15 },
  { id: "d7", domain: "news.portal", category: "News", isBlocked: false, requests: 234, priority: 1 },
  { id: "d8", domain: "cloud.storage", category: "Cloud", isBlocked: false, requests: 567, priority: 5 },
];

const initialMACs: MACEntry[] = [
  { id: "m1", mac: "00:1A:2B:3C:4D:5E", ip: "192.168.1.10", hostname: "alex-laptop", vendor: "Apple Inc.", userId: "1", userName: "Alex Rivera", isManaged: true, lastSeen: "2 min ago", interface: "eth0" },
  { id: "m2", mac: "00:1A:2B:3C:4D:5F", ip: "192.168.1.11", hostname: "alex-phone", vendor: "Apple Inc.", userId: "1", userName: "Alex Rivera", isManaged: true, lastSeen: "5 min ago", interface: "wlan0" },
  { id: "m3", mac: "00:1B:2C:3D:4E:5F", ip: "192.168.1.12", hostname: "maria-workstation", vendor: "Dell Inc.", userId: "2", userName: "Maria Santos", isManaged: true, lastSeen: "15 min ago", interface: "eth0" },
  { id: "m4", mac: "00:1C:2D:3E:4F:60", ip: "192.168.1.13", hostname: "joao-pc", vendor: "ASUSTeK", userId: "3", userName: "João Pedro", isManaged: true, lastSeen: "45 min ago", interface: "eth0" },
  { id: "m5", mac: "00:1D:2E:3F:4A:61", ip: "192.168.1.14", hostname: "guest-device", vendor: "Samsung", userId: undefined, userName: undefined, isManaged: false, lastSeen: "1 hour ago", interface: "wlan0" },
  { id: "m6", mac: "00:1E:2F:3A:4B:62", ip: "192.168.1.15", hostname: "iot-sensor-01", vendor: "Espressif", userId: undefined, userName: undefined, isManaged: false, lastSeen: "30 min ago", interface: "wlan0" },
];

const initialAuditLogs: AuditLog[] = [
  { id: "a1", timestamp: "2024-12-19 14:32:15", user: "alex@netwatch.local", userRole: "admin", action: "CREATE_USER", target: "maria@netwatch.local", details: "Created new operator user", ip: "192.168.1.10", success: true },
  { id: "a2", timestamp: "2024-12-19 14:28:42", user: "alex@netwatch.local", userRole: "admin", action: "TOGGLE_DOMAIN", target: "social.media", details: "Blocked domain social.media", ip: "192.168.1.10", success: true },
  { id: "a3", timestamp: "2024-12-19 14:15:30", user: "maria@netwatch.local", userRole: "operator", action: "ASSIGN_MAC", target: "00:1B:2C:3D:4E:5F", details: "Assigned MAC to user Maria Santos", ip: "192.168.1.12", success: true },
  { id: "a4", timestamp: "2024-12-19 13:52:10", user: "alex@netwatch.local", userRole: "admin", action: "RUN_LOAD_TEST", target: "stress-test-01", details: "Started load test: 100 users, 60s", ip: "192.168.1.10", success: true },
  { id: "a5", timestamp: "2024-12-19 13:45:00", user: "joao@netwatch.local", userRole: "viewer", action: "VIEW_AUDIT", target: "audit-log", details: "Accessed audit log", ip: "192.168.1.13", success: true },
  { id: "a6", timestamp: "2024-12-19 13:30:22", user: "alex@netwatch.local", userRole: "admin", action: "UPDATE_BANK_BYPASS", target: "Caixa", details: "Added caixa.gov.br to bypass list", ip: "192.168.1.10", success: true },
];

const BRAZILIAN_BANKS: BankBypassEntry[] = [
  { id: "b1", name: "Caixa Econômica Federal", domains: ["caixa.gov.br", "www.caixa.gov.br", "internetbanking.caixa.gov.br", "app.caixa.gov.br"], isActive: true, priority: 100 },
  { id: "b2", name: "Banco do Brasil", domains: ["bb.com.br", "www.bb.com.br", "www8.bb.com.br", "app.bb.com.br"], isActive: true, priority: 100 },
  { id: "b3", name: "Itaú Unibanco", domains: ["itau.com.br", "www.itau.com.br", "itau.com.br", "app.itau.com.br"], isActive: true, priority: 100 },
  { id: "b4", name: "Bradesco", domains: ["bradesco.com.br", "www.bradesco.com.br", "banco.bradesco.com.br", "app.bradesco.com.br"], isActive: true, priority: 100 },
  { id: "b5", name: "Santander Brasil", domains: ["santander.com.br", "www.santander.com.br", "netbanking.santander.com.br", "app.santander.com.br"], isActive: true, priority: 100 },
  { id: "b6", name: "Nubank", domains: ["nubank.com.br", "app.nubank.com.br", "api.nubank.com.br"], isActive: true, priority: 100 },
  { id: "b7", name: "Gov.br", domains: ["gov.br", "www.gov.br", "acesso.gov.br", "sso.acesso.gov.br", "cadastro.gov.br"], isActive: true, priority: 100 },
];

const COLORS = ["#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#ef4444"];

function generateTrafficData(): TrafficPoint[] {
  const data: TrafficPoint[] = [];
  const now = new Date();
  for (let i = 23; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 3600000);
    data.push({
      time: time.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      value: Math.floor(200 + Math.random() * 600),
      blocked: Math.floor(Math.random() * 200),
    });
  }
  return data;
}

// ============================================
// COMPONENTS
// ============================================

function StatCard({ title, value, subtitle, icon: Icon, color, trend }: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  trend?: string;
}) {
  return (
    <Card className="bg-slate-900/50 border-slate-800 hover:border-cyan-500/50 transition-colors">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">{title}</p>
            <p className="text-3xl font-bold text-white mt-2">{value}</p>
            {trend && <p className="text-xs text-green-400 mt-1">{trend}</p>}
          </div>
          <div className={`p-3 rounded-xl ${color}`}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
        <p className="text-xs text-slate-500 mt-3">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

function RoleBadge({ role }: { role: "admin" | "operator" | "viewer" }) {
  const config = ROLE_LABELS[role];
  const Icon = config.icon;
  return (
    <Badge variant="outline" className={config.color}>
      <Icon className="w-3 h-3 mr-1" />
      {config.label}
    </Badge>
  );
}

function StatusBadge({ active, label }: { active: boolean; label?: string }) {
  return (
    <Badge variant="outline" className={active ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-slate-600/50 text-slate-400 border-slate-600/30"}>
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${active ? "bg-green-500" : "bg-slate-500"}`} />
      {label || (active ? "Ativo" : "Inativo")}
    </Badge>
  );
}

function CopyButton({ text, label = "Copiado!" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast({ title: label });
    setTimeout(() => setCopied(false), 2000);
  };
  
  return (
    <Button variant="outline" size="sm" onClick={handleCopy} className="gap-1">
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
      <span className="text-xs">{copied ? "✓" : "Copiar"}</span>
    </Button>
  );
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function NetWatchDNS() {
  const [users, setUsers] = useState<DNSUser[]>(initialUsers);
  const [domains, setDomains] = useState<DomainEntry[]>(initialDomains);
  const [macs, setMacs] = useState<MACEntry[]>(initialMACs);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(initialAuditLogs);
  const [banks, setBanks] = useState<BankBypassEntry[]>(BRAZILIAN_BANKS);
  const [trafficData, setTrafficData] = useState<TrafficPoint[]>(generateTrafficData());
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [showAddUser, setShowAddUser] = useState(false);
  const [showAddMAC, setShowAddMAC] = useState(false);
  const [showAddBank, setShowAddBank] = useState(false);
  const [showLoadTest, setShowLoadTest] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState<"admin" | "operator" | "viewer">("viewer");
  const [newMAC, setNewMAC] = useState("");
  const [newMACUserId, setNewMACUserId] = useState("");
  const [newBankName, setNewBankName] = useState("");
  const [newBankDomains, setNewBankDomains] = useState("");
  const [notifications, setNotifications] = useState(true);
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult[]>([]);
  const [runningDiagnostics, setRunningDiagnostics] = useState(false);
  const [loadTests, setLoadTests] = useState<LoadTestResult[]>([]);
  const [runningLoadTest, setRunningLoadTest] = useState<string | null>(null);
  const [loadTestConfig, setLoadTestConfig] = useState<LoadTestConfig>({
    duration: 60,
    concurrentUsers: 50,
    requestsPerSecond: 100,
    targetDomains: ["google.com", "cloudflare.com", "github.com"],
  });
  const { toast } = useToast();

  // Simulate real-time traffic updates
  useEffect(() => {
    const interval = setInterval(() => {
      setTrafficData((prev) => {
        const newPoint: TrafficPoint = {
          time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
          value: Math.floor(200 + Math.random() * 600),
          blocked: Math.floor(Math.random() * 200),
        };
        return [...prev.slice(1), newPoint];
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const addAuditLog = useCallback((log: Omit<AuditLog, "id" | "timestamp">) => {
    const newLog: AuditLog = {
      ...log,
      id: `a${Date.now()}`,
      timestamp: new Date().toLocaleString("pt-BR"),
    };
    setAuditLogs((prev) => [newLog, ...prev.slice(0, 99)]);
  }, []);

  const copyLink = useCallback((link: string) => {
    navigator.clipboard.writeText(link);
    toast({ title: "Link copiado!", description: "O link de acesso foi copiado para a área de transferência." });
  }, [toast]);

  const toggleUser = (userId: string) => {
    setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, isActive: !u.isActive } : u));
    const user = users.find(u => u.id === userId);
    if (user) addAuditLog({ user: user.email, userRole: user.role, action: user.isActive ? "DEACTIVATE_USER" : "ACTIVATE_USER", target: user.name, details: `${user.isActive ? "Deactivated" : "Activated"} user ${user.name}`, ip: "192.168.1.10", success: true });
    toast({ title: "Status atualizado", description: "O status do usuário foi alterado." });
  };

  const toggleDomain = (domainId: string) => {
    setDomains((prev) => prev.map((d) => d.id === domainId ? { ...d, isBlocked: !d.isBlocked } : d));
    const domain = domains.find(d => d.id === domainId);
    if (domain) addAuditLog({ user: "current@user", userRole: "admin", action: "TOGGLE_DOMAIN", target: domain.domain, details: `${domain.isBlocked ? "Unblocked" : "Blocked"} domain ${domain.domain}`, ip: "192.168.1.10", success: true });
  };

  const deleteUser = (userId: string) => {
    const user = users.find(u => u.id === userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (user) addAuditLog({ user: "current@user", userRole: "admin", action: "DELETE_USER", target: user.name, details: `Deleted user ${user.name}`, ip: "192.168.1.10", success: true });
    toast({ title: "Usuário removido", description: "O usuário foi removido do sistema." });
  };

  const addUser = () => {
    if (!newUserName.trim() || !newUserEmail.trim()) {
      toast({ title: "Campos obrigatórios", description: "Preencha o nome e email do usuário.", variant: "destructive" });
      return;
    }
    const newUser: DNSUser = {
      id: Date.now().toString(),
      name: newUserName,
      email: newUserEmail,
      link: `dns://${newUserName.toLowerCase().replace(/\s/g, "-")}-${Math.random().toString(36).substring(7)}`,
      macAddresses: [],
      isActive: true,
      role: newUserRole,
      domainsBlocked: [],
      lastSeen: "Agora",
      traffic: 0,
      devices: 0,
      createdAt: new Date().toISOString().split("T")[0],
    };
    setUsers((prev) => [...prev, newUser]);
    setNewUserName("");
    setNewUserEmail("");
    setNewUserRole("viewer");
    setShowAddUser(false);
    addAuditLog({ user: "current@user", userRole: "admin", action: "CREATE_USER", target: newUserEmail, details: `Created new ${newUserRole} user: ${newUserName}`, ip: "192.168.1.10", success: true });
    toast({ title: "Usuário criado!", description: `${newUserName} foi adicionado como ${ROLE_LABELS[newUserRole].label}.` });
  };

  const addMAC = () => {
    if (!newMAC.trim() || !newMACUserId) {
      toast({ title: "Campos obrigatórios", description: "Preencha o MAC e selecione o usuário.", variant: "destructive" });
      return;
    }
    const user = users.find(u => u.id === newMACUserId);
    const newMACEntry: MACEntry = {
      id: `m${Date.now()}`,
      mac: newMAC.toUpperCase(),
      ip: `192.168.1.${Math.floor(Math.random() * 200) + 20}`,
      hostname: `device-${Math.random().toString(36).substring(7)}`,
      vendor: "Unknown",
      userId: newMACUserId,
      userName: user?.name,
      isManaged: true,
      lastSeen: "Agora",
      interface: "auto",
    };
    setMacs((prev) => [...prev, newMACEntry]);
    setUsers((prev) => prev.map(u => u.id === newMACUserId ? { ...u, macAddresses: [...u.macAddresses, newMAC.toUpperCase()], devices: u.devices + 1 } : u));
    setNewMAC("");
    setNewMACUserId("");
    setShowAddMAC(false);
    addAuditLog({ user: "current@user", userRole: "admin", action: "ASSIGN_MAC", target: newMAC.toUpperCase(), details: `Assigned MAC to ${user?.name}`, ip: "192.168.1.10", success: true });
    toast({ title: "MAC adicionado!", description: `MAC ${newMAC.toUpperCase()} associado a ${user?.name}.` });
  };

  const toggleMAC = (macId: string) => {
    setMacs((prev) => prev.map((m) => m.id === macId ? { ...m, isManaged: !m.isManaged } : m));
  };

  const toggleBank = (bankId: string) => {
    setBanks((prev) => prev.map((b) => b.id === bankId ? { ...b, isActive: !b.isActive } : b));
    const bank = banks.find(b => b.id === bankId);
    if (bank) addAuditLog({ user: "current@user", userRole: "admin", action: "UPDATE_BANK_BYPASS", target: bank.name, details: `${bank.isActive ? "Disabled" : "Enabled"} bank bypass for ${bank.name}`, ip: "192.168.1.10", success: true });
  };

  const addBank = () => {
    if (!newBankName.trim() || !newBankDomains.trim()) {
      toast({ title: "Campos obrigatórios", description: "Preencha o nome e domínios do banco.", variant: "destructive" });
      return;
    }
    const newBank: BankBypassEntry = {
      id: `b${Date.now()}`,
      name: newBankName,
      domains: newBankDomains.split(",").map(d => d.trim()),
      isActive: true,
      priority: 100,
    };
    setBanks((prev) => [...prev, newBank]);
    setNewBankName("");
    setNewBankDomains("");
    setShowAddBank(false);
    addAuditLog({ user: "current@user", userRole: "admin", action: "ADD_BANK_BYPASS", target: newBankName, details: `Added new bank bypass: ${newBankName}`, ip: "192.168.1.10", success: true });
    toast({ title: "Banco adicionado!", description: `${newBankName} adicionado à lista de bypass.` });
  };

  const runDiagnostics = async () => {
    setRunningDiagnostics(true);
    setDiagnostics([]);
    
    const tests: { test: string; fn: () => Promise<DiagnosticResult> }[] = [
      { test: "Resolução DNS (Google)", fn: async () => ({ test: "Resolução DNS (Google)", status: "pass", latency: 12, details: "dns.google resolvido em 12ms", timestamp: new Date().toLocaleTimeString() }) },
      { test: "Resolução DNS (Cloudflare)", fn: async () => ({ test: "Resolução DNS (Cloudflare)", status: "pass", latency: 8, details: "1.1.1.1 resolvido em 8ms", timestamp: new Date().toLocaleTimeString() }) },
      { test: "Conectividade Gateway", fn: async () => ({ test: "Conectividade Gateway", status: "pass", latency: 1, details: "Gateway 192.168.1.1 respondendo", timestamp: new Date().toLocaleTimeString() }) },
      { test: "Tabela ARP", fn: async () => ({ test: "Tabela ARP", status: "pass", latency: 5, details: `${macs.length} entradas ARP ativas`, timestamp: new Date().toLocaleTimeString() }) },
      { test: "Cache DNS Local", fn: async () => ({ test: "Cache DNS Local", status: "warning", latency: 0, details: "Cache hit rate: 87%", timestamp: new Date().toLocaleTimeString() }) },
      { test: "Regras de Bloqueio", fn: async () => ({ test: "Regras de Bloqueio", status: "pass", latency: 3, details: `${domains.filter(d => d.isBlocked).length} domínios bloqueados ativos`, timestamp: new Date().toLocaleTimeString() }) },
      { test: "Bypass Bancário", fn: async () => ({ test: "Bypass Bancário", status: "pass", latency: 2, details: `${banks.filter(b => b.isActive).length} bancos em bypass prioritário`, timestamp: new Date().toLocaleTimeString() }) },
      { test: "Throughput DNS", fn: async () => ({ test: "Throughput DNS", status: "pass", latency: 0, details: "~2.5k req/s processados", timestamp: new Date().toLocaleTimeString() }) },
    ];

    for (const t of tests) {
      setDiagnostics((prev) => [...prev, { test: t.test, status: "running", details: "Executando...", timestamp: new Date().toLocaleTimeString() }]);
      await new Promise(r => setTimeout(r, 300 + Math.random() * 500));
      const result = await t.fn();
      setDiagnostics((prev) => prev.map((d, i) => i === prev.length - 1 ? result : d));
    }
    
    setRunningDiagnostics(false);
    addAuditLog({ user: "current@user", userRole: "admin", action: "RUN_DIAGNOSTICS", target: "full-scan", details: "Executed full network diagnostics", ip: "192.168.1.10", success: true });
    toast({ title: "Diagnóstico concluído", description: "Todos os testes foram executados." });
  };

  const runLoadTest = async () => {
    const testId = `lt${Date.now()}`;
    const newTest: LoadTestResult = {
      id: testId,
      config: { ...loadTestConfig },
      startTime: new Date().toLocaleString("pt-BR"),
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      avgLatency: 0,
      maxLatency: 0,
      minLatency: 9999,
      throughput: 0,
      errors: [],
      status: "running",
    };
    
    setLoadTests((prev) => [newTest, ...prev]);
    setRunningLoadTest(testId);
    addAuditLog({ user: "current@user", userRole: "admin", action: "RUN_LOAD_TEST", target: `load-test-${testId}`, details: `Started load test: ${loadTestConfig.concurrentUsers} users, ${loadTestConfig.duration}s`, ip: "192.168.1.10", success: true });
    
    // Simulate load test
    const totalExpected = loadTestConfig.duration * loadTestConfig.requestsPerSecond;
    let completed = 0;
    let successful = 0;
    let failed = 0;
    let latencies: number[] = [];
    
    const interval = setInterval(() => {
      if (completed >= totalExpected) {
        clearInterval(interval);
        const avgLat = latencies.reduce((a, b) => a + b, 0) / latencies.length || 0;
        const maxLat = Math.max(...latencies) || 0;
        const minLat = Math.min(...latencies) || 0;
        
        setLoadTests((prev) => prev.map(t => t.id === testId ? {
          ...t,
          endTime: new Date().toLocaleString("pt-BR"),
          totalRequests: completed,
          successfulRequests: successful,
          failedRequests: failed,
          avgLatency: Math.round(avgLat),
          maxLatency: maxLat,
          minLatency: minLat,
          throughput: Math.round(completed / loadTestConfig.duration),
          status: "completed",
        } : t));
        setRunningLoadTest(null);
        toast({ title: "Teste de carga concluído", description: `${successful}/${completed} requisições bem-sucedidas.` });
        return;
      }
      
      const batch = Math.min(loadTestConfig.requestsPerSecond, totalExpected - completed);
      for (let i = 0; i < batch; i++) {
        const latency = Math.floor(5 + Math.random() * 50);
        latencies.push(latency);
        if (Math.random() > 0.02) successful++; else failed++;
      }
      completed += batch;
      
      setLoadTests((prev) => prev.map(t => t.id === testId ? {
        ...t,
        totalRequests: completed,
        successfulRequests: successful,
        failedRequests: failed,
        avgLatency: Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length),
        maxLatency: Math.max(...latencies),
        minLatency: Math.min(...latencies),
        throughput: Math.round(completed / ((Date.now() - new Date(newTest.startTime).getTime()) / 1000 || 1)),
      } : t));
    }, 1000);
  };

  const filteredUsers = users.filter(
    (u) => u.name.toLowerCase().includes(searchQuery.toLowerCase()) || u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeUsers = users.filter((u) => u.isActive).length;
  const totalTraffic = trafficData.reduce((acc, p) => acc + p.value, 0);
  const totalBlocked = domains.filter((d) => d.isBlocked).length;
  const managedMACs = macs.filter((m) => m.isManaged).length;

  const categoryData = domains.reduce((acc: { name: string; value: number }[], d) => {
    const existing = acc.find((a) => a.name === d.category);
    if (existing) existing.value += d.requests;
    else acc.push({ name: d.category, value: d.requests });
    return acc;
  }, []);

  const roleData = users.reduce((acc: { name: string; value: number }[], u) => {
    const existing = acc.find((a) => a.name === ROLE_LABELS[u.role].label);
    if (existing) existing.value++;
    else acc.push({ name: ROLE_LABELS[u.role].label, value: 1 });
    return acc;
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-slate-900/80 border-r border-slate-800 backdrop-blur-sm z-40 hidden lg:block">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">NetWatch DNS</h1>
              <p className="text-xs text-slate-400">Pro Console v3</p>
            </div>
          </div>
          <nav className="space-y-1">
            {[
              { id: "dashboard", label: "Dashboard", icon: BarChart2 },
              { id: "users", label: "Usuários & MACs", icon: Users },
              { id: "domains", label: "Domínios & Filtros", icon: Globe },
              { id: "banks", label: "Bypass Bancário", icon: Banknote },
              { id: "audit", label: "Auditoria", icon: ClipboardList },
              { id: "diagnostics", label: "Diagnóstico", icon: Stethoscope },
              { id: "loadtest", label: "Teste de Carga", icon: Rocket },
              { id: "settings", label: "Configurações", icon: Settings },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                  activeTab === tab.id
                    ? "bg-cyan-500/10 text-cyan-400 border-l-2 border-cyan-400"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }`}
              >
                <tab.icon className="w-5 h-5" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
        <div className="absolute bottom-0 p-4 border-t border-slate-800 w-full">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            Sistema Online · DNS Resolvendo
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:ml-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-slate-950/80 backdrop-blur-md border-b border-slate-800">
          <div className="flex items-center justify-between p-4 md:p-6">
            <div className="flex items-center gap-3">
              <div className="lg:hidden">
                <Shield className="w-6 h-6 text-cyan-400" />
              </div>
              <h2 className="text-xl font-semibold hidden md:block">
                {[
                  { id: "dashboard", label: "Dashboard" },
                  { id: "users", label: "Usuários & MACs" },
                  { id: "domains", label: "Domínios & Filtros" },
                  { id: "banks", label: "Bypass Bancário" },
                  { id: "audit", label: "Auditoria" },
                  { id: "diagnostics", label: "Diagnóstico de Rede" },
                  { id: "loadtest", label: "Teste de Carga" },
                  { id: "settings", label: "Configurações" },
                ].find(t => t.id === activeTab)?.label}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative hidden md:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <Input
                  placeholder="Buscar..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-64 bg-slate-900 border-slate-800"
                />
              </div>
              <button className="relative p-2 rounded-lg hover:bg-slate-800">
                <Bell className="w-5 h-5 text-slate-400" />
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-cyan-500 rounded-full text-[10px] text-white flex items-center justify-center">
                  3
                </span>
              </button>
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-sm font-bold text-white">
                AR
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="p-4 md:p-6 space-y-6">
          {/* DASHBOARD TAB */}
          {activeTab === "dashboard" && (
            <>
              {/* Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard title="Usuários Ativos" value={`${activeUsers}/${users.length}`} subtitle="Conectados agora" icon={Users} color="bg-cyan-500/10" trend="+2 hoje" />
                <StatCard title="MACs Gerenciados" value={managedMACs} subtitle={macs.length + " total detectados"} icon={Fingerprint} color="bg-blue-500/10" />
                <StatCard title="Tráfego 24h" value={(totalTraffic / 1000).toFixed(1) + "GB"} subtitle="+3.2% vs ontem" icon={TrendingUp} color="bg-green-500/10" />
                <StatCard title="Domínios Bloqueados" value={totalBlocked} subtitle={domains.length + " configurados"} icon={Shield} color="bg-purple-500/10" />
                <StatCard title="Bancos em Bypass" value={banks.filter(b => b.isActive).length} subtitle="Prioridade máxima" icon={Banknote} color="bg-yellow-500/10" />
              </div>

              {/* Charts Row */}
              <div className="grid lg:grid-cols-3 gap-6">
                {/* Traffic Chart */}
                <Card className="lg:col-span-2 bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-white">Tráfego em Tempo Real</CardTitle>
                        <CardDescription>Últimas 24 horas · Atualização automática</CardDescription>
                      </div>
                      <Badge variant="outline" className="border-cyan-500/50 text-cyan-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                        Live
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trafficData}>
                          <defs>
                            <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="colorBlocked" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <XAxis dataKey="time" stroke="#64748b" fontSize={12} tick={{ fill: '#94a3b8' }} />
                          <YAxis stroke="#64748b" fontSize={12} tick={{ fill: '#94a3b8' }} />
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "8px" }} />
                          <Area type="monotone" dataKey="value" stroke="#06b6d4" fill="url(#colorValue)" strokeWidth={2} />
                          <Area type="monotone" dataKey="blocked" stroke="#ef4444" fill="url(#colorBlocked)" strokeWidth={2} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                {/* Role Distribution */}
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white">Distribuição de Privilégios</CardTitle>
                    <CardDescription>pfSense-style tiers</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={roleData}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={70}
                            dataKey="value"
                            nameKey="name"
                          >
                            {roleData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "8px" }} />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Domain Categories & Quick Stats */}
              <div className="grid lg:grid-cols-2 gap-6">
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white">Requests por Categoria</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={categoryData} layout="vertical">
                          <XAxis type="number" stroke="#64748b" fontSize={12} tick={{ fill: '#94a3b8' }} />
                          <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={12} tick={{ fill: '#94a3b8' }} width={100} />
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                          <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "8px" }} />
                          <Bar dataKey="value" fill="#06b6d4" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-white">Atividade Recente</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {auditLogs.slice(0, 5).map((log, i) => (
                        <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/50 border border-slate-700/50">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${log.success ? "bg-green-500/10" : "bg-red-500/10"}`}>
                            {log.success ? <CheckCircle className="w-4 h-4 text-green-400" /> : <AlertTriangle className="w-4 h-4 text-red-400" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white">{log.action.replace(/_/g, " ")}</p>
                            <p className="text-xs text-slate-500 truncate">{log.details}</p>
                          </div>
                          <span className="text-xs text-slate-600">{log.timestamp.split(" ")[1]}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* System Health */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-xl bg-cyan-500/10"><Cpu className="w-5 h-5 text-cyan-400" /></div>
                      <div>
                        <p className="text-sm text-slate-400">CPU DNS</p>
                        <p className="text-2xl font-bold text-white">{Math.floor(15 + Math.random() * 20)}%</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-xl bg-blue-500/10"><MemoryStick className="w-5 h-5 text-blue-400" /></div>
                      <div>
                        <p className="text-sm text-slate-400">Memória Cache</p>
                        <p className="text-2xl font-bold text-white">{Math.floor(40 + Math.random() * 30)}%</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-xl bg-green-500/10"><HardDrive className="w-5 h-5 text-green-400" /></div>
                      <div>
                        <p className="text-sm text-slate-400">Disco Logs</p>
                        <p className="text-2xl font-bold text-white">{Math.floor(10 + Math.random() * 15)}%</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-xl bg-purple-500/10"><Network className="w-5 h-5 text-purple-400" /></div>
                      <div>
                        <p className="text-sm text-slate-400">Latência Média</p>
                        <p className="text-2xl font-bold text-white">{Math.floor(5 + Math.random() * 10)}ms</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {/* USERS & MACs TAB */}
          {activeTab === "users" && (
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Users */}
              <Card className="lg:col-span-1 bg-slate-900/50 border-slate-800">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-white">Usuários</CardTitle>
                      <CardDescription>{users.length} cadastrados · {activeUsers} ativos</CardDescription>
                    </div>
                    <Button size="sm" onClick={() => setShowAddUser(true)} className="bg-cyan-600 hover:bg-cyan-500">
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[500px]">
                    <div className="px-6 space-y-3 pb-6">
                      {filteredUsers.map((user) => (
                        <div key={user.id} className="p-4 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:border-cyan-500/30 transition-colors">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${user.isActive ? "bg-cyan-500/20 text-cyan-400" : "bg-slate-700 text-slate-500"}`}>
                                {user.name.split(" ").map((n) => n[0]).join("").toUpperCase()}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-medium text-white">{user.name}</p>
                                  <RoleBadge role={user.role} />
                                </div>
                                <p className="text-xs text-slate-500">{user.email}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Switch checked={user.isActive} onCheckedChange={() => toggleUser(user.id)} />
                            </div>
                          </div>
                          <div className="mt-3 flex items-center justify-between flex-wrap gap-2">
                            <CopyButton text={user.link} />
                            <div className="flex items-center gap-2">
                              <StatusBadge active={user.isActive} />
                              <span className="text-xs text-slate-500">{user.devices} dispositivos</span>
                              <button onClick={() => deleteUser(user.id)} className="p-1 rounded hover:bg-red-500/20 text-slate-500 hover:text-red-400">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {user.macAddresses.map((mac) => (
                              <Badge key={mac} variant="outline" className="bg-slate-800/50 border-slate-700 text-slate-300 text-xs font-mono">
                                {mac}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* MAC Addresses */}
              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-white">Endereços MAC (ARP)</CardTitle>
                      <CardDescription>{managedMACs} gerenciados · {macs.length} detectados</CardDescription>
                    </div>
                    <Button size="sm" onClick={() => setShowAddMAC(true)} className="bg-blue-600 hover:bg-blue-500">
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[500px]">
                    <div className="px-6 space-y-2 pb-6">
                      {macs.map((mac) => (
                        <div key={mac.id} className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 transition-colors">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${mac.isManaged ? "bg-cyan-500/10" : "bg-slate-700/50"}`}>
                                {mac.isManaged ? <Check className="w-4 h-4 text-cyan-400" /> : <Wifi className="w-4 h-4 text-slate-500" />}
                              </div>
                              <div>
                                <p className="text-sm font-mono text-white">{mac.mac}</p>
                                <p className="text-xs text-slate-500">{mac.hostname} · {mac.vendor} · {mac.interface}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {mac.userName && (
                                <Badge variant="outline" className="bg-cyan-500/10 border-cyan-500/30 text-cyan-400 text-xs">
                                  {mac.userName}
                                </Badge>
                              )}
                              <Switch
                                checked={mac.isManaged}
                                onCheckedChange={() => toggleMAC(mac.id)}
                              />
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                            <span>IP: {mac.ip}</span>
                            <span>Último: {mac.lastSeen}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          )}

          {/* DOMAINS TAB */}
          {activeTab === "domains" && (
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-white">Filtros de Domínios</CardTitle>
                    <CardDescription>{domains.length} domínios · {totalBlocked} bloqueados · Prioridade configurável</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[500px]">
                  <div className="px-6 space-y-2 pb-6">
                    {domains.map((domain) => (
                      <div key={domain.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${domain.isBlocked ? "bg-red-500/10" : "bg-green-500/10"}`}>
                            {domain.isBlocked ? <Lock className="w-4 h-4 text-red-400" /> : <Unlock className="w-4 h-4 text-green-400" />}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-white">{domain.domain}</p>
                            <p className="text-xs text-slate-500">{domain.category} · {domain.requests} req · Prioridade: {domain.priority}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Switch checked={domain.isBlocked} onCheckedChange={() => toggleDomain(domain.id)} />
                          <Badge variant="outline" className={`text-xs ${domain.isBlocked ? "bg-red-500/10 border-red-500/30 text-red-400" : "bg-green-500/10 border-green-500/30 text-green-400"}`}>
                            {domain.isBlocked ? "BLOQUEADO" : "LIBERADO"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {/* BANKS BYPASS TAB */}
          {activeTab === "banks" && (
            <>
              <div className="grid lg:grid-cols-2 gap-6">
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-white">Bypass Bancário Prioritário</CardTitle>
                        <CardDescription>Estilo MikroTik · Prioridade 100 · Sem bloqueio nem lentidão</CardDescription>
                      </div>
                      <Button size="sm" onClick={() => setShowAddBank(true)} className="bg-yellow-600 hover:bg-yellow-500">
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <ScrollArea className="h-[500px]">
                      <div className="px-6 space-y-3 pb-6">
                        {banks.map((bank) => (
                          <div key={bank.id} className="p-4 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:border-yellow-500/30 transition-colors">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-yellow-500/10 flex items-center justify-center">
                                  <Banknote className="w-5 h-5 text-yellow-400" />
                                </div>
                                <div>
                                  <p className="font-medium text-white">{bank.name}</p>
                                  <p className="text-xs text-slate-500">{bank.domains.length} domínios · Prioridade {bank.priority}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Switch checked={bank.isActive} onCheckedChange={() => toggleBank(bank.id)} />
                                <StatusBadge active={bank.isActive} />
                              </div>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1">
                              {bank.domains.map((d) => (
                                <Badge key={d} variant="outline" className="bg-slate-800/50 border-slate-700 text-slate-300 text-xs font-mono">
                                  {d}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>

                <Card className="bg-slate-900/50 border-slate-800">
                  <CardHeader>
                    <CardTitle className="text-white">Doações & Suporte</CardTitle>
                    <CardDescription>Mantenha o NetWatch DNS vivo</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="p-4 rounded-lg bg-gradient-to-br from-yellow-500/10 to-orange-500/10 border border-yellow-500/30">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-yellow-500/20 flex items-center justify-center">
                          <Banknote className="w-5 h-5 text-yellow-400" />
                        </div>
                        <div>
                          <p className="font-medium text-white">PIX</p>
                          <p className="text-sm text-slate-400">Chave: tecnicoyurijunior@gmail.com</p>
                        </div>
                      </div>
                      <CopyButton text="tecnicoyurijunior@gmail.com" label="Chave PIX copiada!" />
                    </div>
                    <div className="p-4 rounded-lg bg-gradient-to-br from-orange-500/10 to-amber-500/10 border border-orange-500/30">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center">
                          <Bitcoin className="w-5 h-5 text-orange-400" />
                        </div>
                        <div>
                          <p className="font-medium text-white">Bitcoin Lightning</p>
                          <p className="text-sm text-slate-400">edgytyphoon45@walletofsatoshi.com</p>
                        </div>
                      </div>
                      <CopyButton text="edgytyphoon45@walletofsatoshi.com" label="Endereço Lightning copiado!" />
                    </div>
                    <div className="p-4 rounded-lg bg-slate-800/50 border border-slate-700">
                      <p className="text-sm text-slate-300 mb-3">Ou apoie no GitHub:</p>
                      <Button variant="outline" className="w-full gap-2">
                        <ExternalLink className="w-4 h-4" />
                        Ver no GitHub
                      </Button>
                    </div>
                  </CardContent                </Card>
              </div>
            </>
          )}

          {/* AUDIT TAB */}
          {activeTab === "audit" && (
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-white">Trilha de Auditoria</CardTitle>
                    <CardDescription>{auditLogs.length} eventos registrados · Imutável</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Select>
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Todas ações" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todas</SelectItem>
                        <SelectItem value="CREATE_USER">Criar Usuário</SelectItem>
                        <SelectItem value="DELETE_USER">Deletar Usuário</SelectItem>
                        <SelectItem value="TOGGLE_DOMAIN">Alternar Domínio</SelectItem>
                        <SelectItem value="ASSIGN_MAC">Atribuir MAC</SelectItem>
                        <SelectItem value="RUN_LOAD_TEST">Teste de Carga</SelectItem>
                        <SelectItem value="UPDATE_BANK_BYPASS">Bypass Bancário</SelectItem>
                        <SelectItem value="RUN_DIAGNOSTICS">Diagnóstico</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button variant="outline" className="gap-1">
                      <Download className="w-4 h-4" />
                      Exportar
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[500px]">
                  <div className="p-6">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400">
                            <th className="text-left p-3">Timestamp</th>
                            <th className="text-left p-3">Usuário</th>
                            <th className="text-left p-3">Role</th>
                            <th className="text-left p-3">Ação</th>
                            <th className="text-left p-3">Alvo</th>
                            <th className="text-left p-3">Detalhes</th>
                            <th className="text-left p-3">IP</th>
                            <th className="text-left p-3">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {auditLogs.map((log, i) => (
                            <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-800/50">
                              <td className="p-3 text-slate-400 font-mono">{log.timestamp}</td>
                              <td className="p-3 text-white">{log.user}</td>
                              <td className="p-3"><RoleBadge role={log.userRole as "admin" | "operator" | "viewer"} /></td>
                              <td className="p-3 font-mono text-xs text-slate-300">{log.action}</td>
                              <td className="p-3 text-slate-300">{log.target}</td>
                              <td className="p-3 text-slate-500 max-w-xs truncate">{log.details}</td>
                              <td className="p-3 font-mono text-xs text-slate-500">{log.ip}</td>
                              <td className="p-3">
                                {log.success ? (
                                  <Badge variant="outline" className="bg-green-500/10 border-green-500/30 text-green-400">
                                    <CheckCircle className="w-3 h-3 mr-1" /> Sucesso
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="bg-red-500/10 border-red-500/30 text-red-400">
                                    <AlertTriangle className="w-3 h-3 mr-1" /> Falha
                                  </Badge>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </ScrollArea>
              </CardContent            </Card>
          )}

          {/* DIAGNOSTICS TAB */}
          {activeTab === "diagnostics" && (
            <div className="grid lg:grid-cols-2 gap-6">
              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-white">Diagnóstico de Rede</CardTitle>
                      <CardDescription>Testes automatizados de conectividade e DNS</CardDescription>
                    </div>
                    <Button 
                      onClick={runDiagnostics} 
                      disabled={runningDiagnostics}
                      className="bg-cyan-600 hover:bg-cyan-500"
                    >
                      {runningDiagnostics ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Executando...
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          Executar Diagnóstico
                        </>
                      )}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[500px]">
                    <div className="p-6 space-y-3">
                      {diagnostics.length === 0 ? (
                        <div className="text-center py-12 text-slate-500">
                          <Stethoscope className="w-12 h-12 mx-auto mb-4 opacity-30" />
                          <p>Clique em "Executar Diagnóstico" para iniciar os testes</p>
                        </div>
                      ) : (
                        diagnostics.map((diag, i) => (
                          <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50 border border-slate-700/50">
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                diag.status === "pass" ? "bg-green-500/10" :
                                diag.status === "fail" ? "bg-red-500/10" :
                                diag.status === "warning" ? "bg-yellow-500/10" :
                                "bg-cyan-500/10"
                              }`}>
                                {diag.status === "pass" && <CheckCircle className="w-4 h-4 text-green-400" />}
                                {diag.status === "fail" && <X className="w-4 h-4 text-red-400" />}
                                {diag.status === "warning" && <AlertTriangle className="w-4 h-4 text-yellow-400" />}
                                {diag.status === "running" && <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />}
                              </div>
                              <div>
                                <p className="text-sm font-medium text-white">{diag.test}</p>
                                <p className="text-xs text-slate-500">{diag.details}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              {diag.latency !== undefined && <span className="text-xs text-slate-400">{diag.latency}ms</span>}
                              <span className="text-xs text-slate-600 ml-2">{diag.timestamp}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </CardContent              </Card>

              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader>
                  <CardTitle className="text-white">Ferramentas de Rede</CardTitle>
                  <CardDescription>Utilitários para troubleshooting</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Button variant="outline" className="w-full justify-start gap-3">
                    <Terminal className="w-4 h-4" />
                    <div className="text-left">
                      <p className="font-medium">DNS Lookup</p>
                      <p className="text-xs text-slate-500">Consulta DNS manual (dig/nslookup)</p>
                    </div>
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-3">
                    <Network className="w-4 h-4" />
                    <div className="text-left">
                      <p className="font-medium">Traceroute</p>
                      <p className="text-xs text-slate-500">Rastreamento de rota até destino</p>
                    </div>
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-3">
                    <ScanLine className="w-4 h-4" />
                    <div className="text-left">
                      <p className="font-medium">Port Scanner</p>
                      <p className="text-xs text-slate-500">Varredura de portas TCP/UDP</p>
                    </div>
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-3">
                    <Waves className="w-4 h-4" />
                    <div className="text-left">
                      <p className="font-medium">Ping Contínuo</p>
                      <p className="text-xs text-slate-500">Monitoramento de latência em tempo real</p>
                    </div>
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-3">
                    <Database className="w-4 h-4" />
                    <div className="text-left">
                      <p className="font-medium">Cache Inspector</p>
                      <p className="text-xs text-slate-500">Visualizar cache DNS local</p>
                    </div>
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-3">
                    <Key className="w-4 h-4" />
                    <div className="text-left">
                      <p className="font-medium">DNSSEC Validator</p>
                      <p className="text-xs text-slate-500">Validar assinaturas DNSSEC</p>
                    </div>
                  </Button>
                </CardContent              </Card>
            </div>
          )}

          {/* LOAD TEST TAB */}
          {activeTab === "loadtest" && (
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Config */}
              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader>
                  <CardTitle className="text-white">Configurar Teste de Carga</CardTitle>
                  <CardDescription>Para validação do TCC · Simula tráfego real</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Duração (segundos)</Label>
                    <Input
                      type="number"
                      value={loadTestConfig.duration}
                      onChange={(e) => setLoadTestConfig({ ...loadTestConfig, duration: parseInt(e.target.value) })}
                      className="mt-1 bg-slate-800 border-slate-700"
                    />
                  </div>
                  <div>
                    <Label>Usuários Concorrentes</Label>
                    <Input
                      type="number"
                      value={loadTestConfig.concurrentUsers}
                      onChange={(e) => setLoadTestConfig({ ...loadTestConfig, concurrentUsers: parseInt(e.target.value) })}
                      className="mt-1 bg-slate-800 border-slate-700"
                    />
                  </div>
                  <div>
                    <Label>Requisições/segundo por usuário</Label>
                    <Input
                      type="number"
                      value={loadTestConfig.requestsPerSecond}
                      onChange={(e) => setLoadTestConfig({ ...loadTestConfig, requestsPerSecond: parseInt(e.target.value) })}
                      className="mt-1 bg-slate-800 border-slate-700"
                    />
                  </div>
                  <div>
                    <Label>Domínios Alvo (um por linha)</Label>
                    <textarea
                      value={loadTestConfig.targetDomains.join("\n")}
                      onChange={(e) => setLoadTestConfig({ ...loadTestConfig, targetDomains: e.target.value.split("\n").filter(d => d.trim()) })}
                      className="mt-1 w-full bg-slate-800 border-slate-700 rounded-lg p-3 text-white h-32 font-mono text-sm resize-none"
                    />
                  </div>
                  <Button 
                    onClick={runLoadTest} 
                    disabled={runningLoadTest}
                    className="w-full bg-cyan-600 hover:bg-cyan-500"
                  >
                    {runningLoadTest ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Executando...
                      </>
                    ) : (
                      <>
                        <Rocket className="w-4 h-4" />
                        Iniciar Teste de Carga
                      </>
                    )}
                  </Button>
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700 text-xs text-slate-400">
                    <p className="font-medium text-white mb-1">Estimativa:</p>
                    <p>Total de requisições: ~{loadTestConfig.duration * loadTestConfig.requestsPerSecond}</p>
                    <p>Throughput alvo: {loadTestConfig.concurrentUsers * loadTestConfig.requestsPerSecond} req/s</p>
                  </div>
                </CardContent              </Card>

              {/* Running Test / Results */}
              <Card className="lg:col-span-2 bg-slate-900/50 border-slate-800">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-white">Testes de Carga</CardTitle>
                      <CardDescription>Histórico de execuções</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[500px]">
                    <div className="p-6 space-y-4">
                      {loadTests.length === 0 ? (
                        <div className="text-center py-12 text-slate-500">
                          <Rocket className="w-12 h-12 mx-auto mb-4 opacity-30" />
                          <p>Nenhum teste executado ainda</p>
                          <p className="text-xs">Configure e clique em "Iniciar Teste de Carga"</p>
                        </div>
                      ) : (
                        loadTests.map((test) => (
                          <div key={test.id} className="p-4 rounded-lg bg-slate-800/50 border border-slate-700/50">
                            <div className="flex items-center justify-between mb-3">
                              <div>
                                <p className="font-medium text-white">Teste #{test.id.slice(-6)}</p>
                                <p className="text-xs text-slate-500">Iniciado: {test.startTime} · {test.config.concurrentUsers} users · {test.config.duration}s</p>
                              </div>
                              <Badge variant="outline" className={
                                test.status === "running" ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-400" :
                                test.status === "completed" ? "bg-green-500/10 border-green-500/30 text-green-400" :
                                "bg-red-500/10 border-red-500/30 text-red-400"
                              }>
                                {test.status === "running" && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                                {test.status === "running" && "Executando"}
                                {test.status === "completed" && <CheckCircle className="w-3 h-3 mr-1" />}
                                {test.status === "completed" && "Concluído"}
                                {test.status === "failed" && <AlertTriangle className="w-3 h-3 mr-1" />}
                                {test.status === "failed" && "Falhou"}
                              </Badge>
                            </div>
                            
                            {test.status !== "running" && (
                              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-sm">
                                <div className="p-3 rounded bg-slate-900/50">
                                  <p className="text-slate-500">Total Reqs</p>
                                  <p className="font-bold text-white">{test.totalRequests.toLocaleString()}</p>
                                </div>
                                <div className="p-3 rounded bg-slate-900/50">
                                  <p className="text-slate-500">Sucesso</p>
                                  <p className="font-bold text-green-400">{test.successfulRequests.toLocaleString()}</p>
                                </div>
                                <div className="p-3 rounded bg-slate-900/50">
                                  <p className="text-slate-500">Falhas</p>
                                  <p className="font-bold text-red-400">{test.failedRequests.toLocaleString()}</p>
                                </div>
                                <div className="p-3 rounded bg-slate-900/50">
                                  <p className="text-slate-500">Lat. Média</p>
                                  <p className="font-bold text-white">{test.avgLatency}ms</p>
                                </div>
                                <div className="p-3 rounded bg-slate-900/50">
                                  <p className="text-slate-500">Lat. Máx</p>
                                  <p className="font-bold text-yellow-400">{test.maxLatency}ms</p>
                                </div>
                                <div className="p-3 rounded bg-slate-900/50">
                                  <p className="text-slate-500">Throughput</p>
                                  <p className="font-bold text-cyan-400">{test.throughput} req/s</p>
                                </div>
                              </div>
                            )}
                            
                            {test.status === "running" && (
                              <div className="mt-3">
                                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-cyan-500 transition-all duration-300" 
                                    style={{ width: `${Math.min(100, (test.totalRequests / (test.config.duration * test.config.requestsPerSecond)) * 100)}%` }}
                                  />
                                </div>
                                <p className="text-xs text-slate-500 mt-1">{test.totalRequests} / {test.config.duration * test.config.requestsPerSecond} requisições</p>
                              </div>
                            )}
                            
                            {test.errors.length > 0 && (
                              <div className="mt-3 p-3 rounded bg-red-500/10 border border-red-500/30">
                                <p className="text-xs text-red-400 font-medium">Erros:</p>
                                <ul className="text-xs text-slate-400 mt-1 space-y-1">
                                  {test.errors.slice(0, 3).map((e, i) => <li key={i} className="font-mono">{e}</li>)}
                                  {test.errors.length > 3 && <li className="font-mono">... e mais {test.errors.length - 3} erros</li>}
                                </ul>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </CardContent              </Card>
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === "settings" && (
            <div className="grid lg:grid-cols-2 gap-6">
              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader>
                  <CardTitle className="text-white">Configurações do Sistema</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-slate-400" />
                      <span className="text-sm text-slate-300">Notificações</span>
                    </div>
                    <Switch checked={notifications} onCheckedChange={setNotifications} />
                  </div>
                  <Separator className="bg-slate-800" />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-slate-400" />
                      <span className="text-sm text-slate-300">Logs detalhados</span>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <Separator className="bg-slate-800" />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-slate-400" />
                      <span className="text-sm text-slate-300">Modo Turbo DNS</span>
                    </div>
                    <Switch />
                  </div>
                  <Separator className="bg-slate-800" />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-slate-400" />
                      <span className="text-sm text-slate-300">DNSSEC Validation</span>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <Separator className="bg-slate-800" />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldOff className="w-4 h-4 text-slate-400" />
                      <span className="text-sm text-slate-300">Modo Manutenção</span>
                    </div>
                    <Switch />
                  </div>
                  <Separator className="bg-slate-800" />
                  <Button className="w-full bg-slate-800 hover:bg-slate-700 text-white">
                    <Download className="w-4 h-4 mr-2" />
                    Exportar Configuração Completa
                  </Button>
                  <Button variant="outline" className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10">
                    <Trash2 className="w-4 h-4 mr-2" />
                    Resetar para Padrão
                  </Button>
                </CardContent              </Card>

              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader>
                  <CardTitle className="text-white">Informações do Sistema</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Versão</span>
                      <span className="font-mono text-white">NetWatch DNS v3.0.0</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Build</span>
                      <span className="font-mono text-white">2024.12.19-rc1</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Node.js</span>
                      <span className="font-mono text-white">v20.10.0</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Uptime</span>
                      <span className="font-mono text-white">15d 4h 32m</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Licença</span>
                      <span className="font-mono text-white">MIT</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Repositório</span>
                      <span className="font-mono text-white">github.com/seu-usuario/netwatch-dns</span>
                    </div>
                  </div>
                </CardContent              </Card>
            </div>
          )}

        </div>
      </main>

      {/* Dialogs */}
      <Dialog open={showAddUser} onOpenChange={setShowAddUser}>
        <DialogContent className="bg-slate-900 border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-white">Adicionar Usuário</DialogTitle>
            <DialogDescription>Crie um novo perfil com acesso personalizado e nível de privilégio</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label className="text-slate-300">Nome</Label>
              <Input value={newUserName} onChange={(e) => setNewUserName(e.target.value)} placeholder="Nome completo" className="mt-1 bg-slate-800 border-slate-700" />
            </div>
            <div>
              <Label className="text-slate-300">Email</Label>
              <Input value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} placeholder="email@exemplo.com" type="email" className="mt-1 bg-slate-800 border-slate-700" />
            </div>
            <div>
              <Label className="text-slate-300">Nível de Privilégio</Label>
              <Select value={newUserRole} onValueChange={setNewUserRole}>
                <SelectTrigger className="mt-1 bg-slate-800 border-slate-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Administrador (acesso total + auditoria)</SelectItem>
                  <SelectItem value="operator">Operador (gerencia domínios, MACs, diagnósticos)</SelectItem>
                  <SelectItem value="viewer">Visualizador (somente leitura + exportar)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddUser(false)}>Cancelar</Button>
              <Button onClick={addUser} className="bg-cyan-600 hover:bg-cyan-500">Criar Usuário</Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddMAC} onOpenChange={setShowAddMAC}>
        <DialogContent className="bg-slate-900 border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-white">Adicionar Endereço MAC</DialogTitle>
            <DialogDescription>Associe um MAC detectado via ARP a um usuário</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label className="text-slate-300">Endereço MAC</Label>
              <Input value={newMAC} onChange={(e) => setNewMAC(e.target.value.toUpperCase())} placeholder="00:1A:2B:3C:4D:5E" className="mt-1 bg-slate-800 border-slate-700 font-mono" />
            </div>
            <div>
              <Label className="text-slate-300">Usuário</Label>
              <Select value={newMACUserId} onValueChange={setNewMACUserId}>
                <SelectTrigger className="mt-1 bg-slate-800 border-slate-700">
                  <SelectValue placeholder="Selecione um usuário" />
                </SelectTrigger>
                <SelectContent>
                  {users.filter(u => u.isActive).map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name} ({u.email})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddMAC(false)}>Cancelar</Button>
              <Button onClick={addMAC} className="bg-blue-600 hover:bg-blue-500">Adicionar MAC</Button>
            </DialogFooter>
          </div>
        </DialogContent      </Dialog>

      <Dialog open={showAddBank} onOpenChange={setShowAddBank}>
        <DialogContent className="bg-slate-900 border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-white">Adicionar Banco ao Bypass</DialogTitle>
            <DialogDescription>Configure domínios bancários com prioridade máxima (estilo MikroTik)</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label className="text-slate-300">Nome do Banco</Label>
              <Input value={newBankName} onChange={(e) => setNewBankName(e.target.value)} placeholder="Ex: Banco Inter" className="mt-1 bg-slate-800 border-slate-700" />
            </div>
            <div>
              <Label className="text-slate-300">Domínios (separados por vírgula)</Label>
              <Input value={newBankDomains} onChange={(e) => setNewBankDomains(e.target.value)} placeholder="inter.com.br, www.inter.com.br, app.inter.com.br" className="mt-1 bg-slate-800 border-slate-700" />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddBank(false)}>Cancelar</Button>
              <Button onClick={addBank} className="bg-yellow-600 hover:bg-yellow-500">Adicionar Banco</Button>
            </DialogFooter>
          </div>
        </DialogContent      </Dialog>

      <Toaster />
    </div>
  );
}