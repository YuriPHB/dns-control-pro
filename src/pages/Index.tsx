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
} from "recharts";

// Types
interface DNSUser {
  id: string;
  name: string;
  email: string;
  link: string;
  isActive: boolean;
  domainsBlocked: string[];
  lastSeen: string;
  traffic: number;
  devices: number;
  avatar?: string;
}

interface DomainEntry {
  id: string;
  domain: string;
  category: string;
  isBlocked: boolean;
  requests: number;
}

interface TrafficPoint {
  time: string;
  value: number;
  blocked: number;
}

// Initial data
const initialUsers: DNSUser[] = [
  {
    id: "1",
    name: "Alex Rivera",
    email: "alex@company.com",
    link: "dns://alex-4f8a2b",
    isActive: true,
    domainsBlocked: ["social.media", "gaming.net", "streaming.tv"],
    lastSeen: "2 min ago",
    traffic: 245,
    devices: 3,
  },
  {
    id: "2",
    name: "Maria Santos",
    email: "maria@company.com",
    link: "dns://maria-9c3d1e",
    isActive: true,
    domainsBlocked: ["ads.tracking", "analytics.net"],
    lastSeen: "15 min ago",
    traffic: 128,
    devices: 2,
  },
  {
    id: "3",
    name: "João Pedro",
    email: "joao@company.com",
    link: "dns://joao-7b2f4a",
    isActive: false,
    domainsBlocked: ["tracking.com"],
    lastSeen: "45 min ago",
    traffic: 89,
    devices: 1,
  },
  {
    id: "4",
    name: "Ana Costa",
    email: "ana@company.com",
    link: "dns://ana-2e6c8d",
    isActive: true,
    domainsBlocked: ["social.media", "gaming.net", "streaming.tv", "ads.tracking"],
    lastSeen: "5 min ago",
    traffic: 312,
    devices: 4,
  },
];

const initialDomains: DomainEntry[] = [
  { id: "d1", domain: "social.media", category: "Social", isBlocked: true, requests: 1240 },
  { id: "d2", domain: "gaming.net", category: "Gaming", isBlocked: true, requests: 856 },
  { id: "d3", domain: "streaming.tv", category: "Streaming", isBlocked: false, requests: 432 },
  { id: "d4", domain: "ads.tracking", category: "Ads", isBlocked: true, requests: 2340 },
  { id: "d5", domain: "analytics.net", category: "Analytics", isBlocked: false, requests: 189 },
  { id: "d6", domain: "tracking.com", category: "Tracking", isBlocked: true, requests: 967 },
  { id: "d7", domain: "news.portal", category: "News", isBlocked: false, requests: 234 },
  { id: "d8", domain: "cloud.storage", category: "Cloud", isBlocked: false, requests: 567 },
];

const COLORS = ["#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b"];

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

export default function Index() {
  const [users, setUsers] = useState<DNSUser[]>(initialUsers);
  const [domains, setDomains] = useState<DomainEntry[]>(initialDomains);
  const [trafficData, setTrafficData] = useState<TrafficPoint[]>(generateTrafficData());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<DNSUser | null>(null);
  const [showUserDialog, setShowUserDialog] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [notifications, setNotifications] = useState(true);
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

  const copyLink = useCallback((link: string) => {
    navigator.clipboard.writeText(link);
    toast({
      title: "Link copiado!",
      description: "O link de acesso foi copiado para a área de transferência.",
    });
  }, [toast]);

  const toggleUser = (userId: string) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, isActive: !u.isActive } : u
      )
    );
    toast({
      title: "Status atualizado",
      description: "O status do usuário foi alterado.",
    });
  };

  const toggleDomain = (domainId: string) => {
    setDomains((prev) =>
      prev.map((d) =>
        d.id === domainId ? { ...d, isBlocked: !d.isBlocked } : d
      )
    );
  };

  const deleteUser = (userId: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    toast({
      title: "Usuário removido",
      description: "O usuário foi removido do sistema.",
    });
  };

  const addUser = () => {
    if (!newUserName.trim() || !newUserEmail.trim()) {
      toast({
        title: "Campos obrigatórios",
        description: "Preencha o nome e email do usuário.",
        variant: "destructive",
      });
      return;
    }
    const newUser: DNSUser = {
      id: Date.now().toString(),
      name: newUserName,
      email: newUserEmail,
      link: `dns://${newUserName.toLowerCase().replace(/\s/g, "-")}-${Math.random().toString(36).substring(7)}`,
      isActive: true,
      domainsBlocked: [],
      lastSeen: "Agora",
      traffic: 0,
      devices: 1,
    };
    setUsers((prev) => [...prev, newUser]);
    setNewUserName("");
    setNewUserEmail("");
    setShowAddUser(false);
    toast({
      title: "Usuário criado!",
      description: `${newUserName} foi adicionado ao sistema.`,
    });
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeUsers = users.filter((u) => u.isActive).length;
  const totalTraffic = trafficData.reduce((acc, p) => acc + p.value, 0);
  const totalBlocked = domains.filter((d) => d.isBlocked).length;

  const categoryData = domains.reduce((acc: { name: string; value: number }[], d) => {
    const existing = acc.find((a) => a.name === d.category);
    if (existing) {
      existing.value += d.requests;
    } else {
      acc.push({ name: d.category, value: d.requests });
    }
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
              <h1 className="text-lg font-bold text-white">DNS Control</h1>
              <p className="text-xs text-slate-400">Pro Console</p>
            </div>
          </div>
          <nav className="space-y-2">
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-cyan-500/10 text-cyan-400 border-l-2 border-cyan-400">
              <BarChart2 className="w-5 h-5" />
              Dashboard
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors">
              <Users className="w-5 h-5" />
              Usuários
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors">
              <Globe className="w-5 h-5" />
              Domínios
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors">
              <Activity className="w-5 h-5" />
              Monitoramento
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors">
              <Settings className="w-5 h-5" />
              Configurações
            </button>
          </nav>
        </div>
        <div className="absolute bottom-0 p-4 border-t border-slate-800 w-full">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            Sistema Online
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
              <h2 className="text-xl font-semibold hidden md:block">Painel de Controle</h2>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative hidden md:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <Input
                  placeholder="Buscar usuários..."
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

        {/* Dashboard Content */}
        <div className="p-4 md:p-6 space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-slate-900/50 border-slate-800 hover:border-cyan-500/50 transition-colors">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-400">Usuários Ativos</p>
                    <p className="text-3xl font-bold text-white mt-2">{activeUsers}<span className="text-lg text-slate-500">/{users.length}</span></p>
                  </div>
                  <div className="p-3 rounded-xl bg-cyan-500/10">
                    <Users className="w-6 h-6 text-cyan-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-800 hover:border-blue-500/50 transition-colors">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-400">Tráfego Hoje</p>
                    <p className="text-3xl font-bold text-white mt-2">{(totalTraffic / 1000).toFixed(1)}<span className="text-lg text-slate-500">GB</span></p>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-500/10">
                    <TrendingUp className="w-6 h-6 text-blue-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-800 hover:border-purple-500/50 transition-colors">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-400">Domínios Bloqueados</p>
                    <p className="text-3xl font-bold text-white mt-2">{totalBlocked}<span className="text-lg text-slate-500">/{domains.length}</span></p>
                  </div>
                  <div className="p-3 rounded-xl bg-purple-500/10">
                    <Shield className="w-6 h-6 text-purple-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border-slate-800 hover:border-green-500/50 transition-colors">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-400">Status</p>
                    <p className="text-3xl font-bold text-green-400 mt-2">Online</p>
                  </div>
                  <div className="p-3 rounded-xl bg-green-500/10">
                    <CheckCircle className="w-6 h-6 text-green-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row */}
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Traffic Chart */}
            <Card className="lg:col-span-2 bg-slate-900/50 border-slate-800">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-white">Tráfego em Tempo Real</CardTitle>
                    <CardDescription>Últimas 24 horas</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="outline" className="border-cyan-500/50 text-cyan-400">Live</Badge>
                  </div>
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
                      <XAxis dataKey="time" stroke="#64748b" fontSize={12} />
                      <YAxis stroke="#64748b" fontSize={12} />
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <Tooltip
                        contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: "8px" }}
                      />
                      <Area type="monotone" dataKey="value" stroke="#06b6d4" fill="url(#colorValue)" strokeWidth={2} />
                      <Area type="monotone" dataKey="blocked" stroke="#ef4444" fill="url(#colorBlocked)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Category Pie Chart */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader>
                <CardTitle className="text-white">Por Categoria</CardTitle>
                <CardDescription>Distribuição de requests</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        dataKey="value"
                        nameKey="name"
                      >
                        {categoryData.map((entry, index) => (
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

          {/* Users & Domains Section */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Users Card */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-white">Usuários</CardTitle>
                    <CardDescription>{users.length} usuários cadastrados</CardDescription>
                  </div>
                  <Button size="sm" onClick={() => setShowAddUser(true)} className="bg-cyan-600 hover:bg-cyan-500">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-80">
                  <div className="px-6 space-y-3 pb-6">
                    {filteredUsers.map((user) => (
                      <div
                        key={user.id}
                        className="p-4 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:border-cyan-500/30 transition-colors group"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                              user.isActive
                                ? "bg-cyan-500/20 text-cyan-400"
                                : "bg-slate-700 text-slate-500"
                            }`}>
                              {user.name.split(" ").map((n) => n[0]).join("").toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-white">{user.name}</p>
                              <p className="text-xs text-slate-500">{user.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={user.isActive}
                              onCheckedChange={() => toggleUser(user.id)}
                            />
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <button
                            onClick={() => copyLink(user.link)}
                            className="flex items-center gap-2 px-2 py-1 rounded bg-slate-700/50 text-cyan-400 text-xs font-mono hover:bg-slate-700"
                          >
                            <span>{user.link}</span>
                            <Copy className="w-3 h-3" />
                          </button>
                          <div className="flex items-center gap-2">
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              user.isActive
                                ? "bg-green-500/20 text-green-400"
                                : "bg-slate-600/50 text-slate-400"
                            }`}>
                              {user.isActive ? "Online" : "Offline"}
                            </span>
                            <button
                              onClick={() => deleteUser(user.id)}
                              className="p-1 rounded hover:bg-red-500/20 text-slate-500 hover:text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Domains Card */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-white">Filtros de Domínios</CardTitle>
                    <CardDescription>{domains.length} domínios configurados</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-slate-700 text-slate-400">
                    {totalBlocked} bloqueados
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-80">
                  <div className="px-6 space-y-2 pb-6">
                    {domains.map((domain) => (
                      <div
                        key={domain.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            domain.isBlocked ? "bg-red-500/10" : "bg-green-500/10"
                          }`}>
                            {domain.isBlocked ? (
                              <Lock className="w-4 h-4 text-red-400" />
                            ) : (
                              <Unlock className="w-4 h-4 text-green-400" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-white">{domain.domain}</p>
                            <p className="text-xs text-slate-500">{domain.category} · {domain.requests} req</p>
                          </div>
                        </div>
                        <Switch
                          checked={domain.isBlocked}
                          onCheckedChange={() => toggleDomain(domain.id)}
                        />
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          {/* Bottom Row - Activity & Quick Actions */}
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Recent Activity */}
            <Card className="lg:col-span-2 bg-slate-900/50 border-slate-800">
              <CardHeader>
                <CardTitle className="text-white">Atividade Recente</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[
                    { icon: Shield, color: "text-cyan-400", bg: "bg-cyan-500/10", title: "Domínio bloqueado", desc: "social.media foi adicionado à lista de bloqueio", time: "2 min" },
                    { icon: Users, color: "text-blue-400", bg: "bg-blue-500/10", title: "Novo usuário conectado", desc: "Ana Costa está online", time: "5 min" },
                    { icon: TrendingUp, color: "text-green-400", bg: "bg-green-500/10", title: "Pico de tráfego", desc: "Tráfego atingiu 850 req/min", time: "12 min" },
                    { icon: Lock, color: "text-red-400", bg: "bg-red-500/10", title: "Tentativa de acesso bloqueada", desc: "gaming.net foi bloqueado para João Pedro", time: "15 min" },
                  ].map((activity, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-lg ${activity.bg} flex items-center justify-center flex-shrink-0`}>
                        <activity.icon className={`w-5 h-5 ${activity.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white">{activity.title}</p>
                        <p className="text-xs text-slate-500 truncate">{activity.desc}</p>
                      </div>
                      <span className="text-xs text-slate-600">{activity.time}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Quick Settings */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader>
                <CardTitle className="text-white">Configurações Rápidas</CardTitle>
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
                    <span className="text-sm text-slate-300">Modo Turbo</span>
                  </div>
                  <Switch />
                </div>
                <Separator className="bg-slate-800" />
                <Button className="w-full bg-slate-800 hover:bg-slate-700 text-white">
                  <Download className="w-4 h-4 mr-2" />
                  Exportar Relatório
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Add User Dialog */}
      <Dialog open={showAddUser} onOpenChange={setShowAddUser}>
        <DialogContent className="bg-slate-900 border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-white">Adicionar Usuário</DialogTitle>
            <DialogDescription>Crie um novo perfil com acesso personalizado</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label className="text-slate-300">Nome</Label>
              <Input
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Nome completo"
                className="mt-1 bg-slate-800 border-slate-700"
              />
            </div>
            <div>
              <Label className="text-slate-300">Email</Label>
              <Input
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="email@exemplo.com"
                type="email"
                className="mt-1 bg-slate-800 border-slate-700"
              />
            </div>
            <Button onClick={addUser} className="w-full bg-cyan-600 hover:bg-cyan-500">
              Criar Usuário
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Toaster />
    </div>
  );
}