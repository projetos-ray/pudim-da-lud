"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BanknoteArrowDown, BarChart3, CircleDollarSign, Cloud, Download, FileText, History, LogOut, Moon, PackageCheck, Pencil, Plus, ReceiptText, RefreshCw, ShoppingBag, Sun, Trash2, TrendingUp, Upload, WalletCards } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type PaymentMethod = "Pix" | "Dinheiro" | "Cartão" | "Fiado" | "Não informado";
type PuddingFlavor = "Tradicional" | "Chocolate 50% cacau" | "Café" | "Leite Ninho" | "Pudim de Leite Ninho com Geleia de Maracujá" | "Chocolate 100% cacau" | "Pudim de Leite Ninho com Geleia de Frutas Vermelhas" | "Pudim de Leite Ninho com Geleia de Morango";
type JellyFlavor = "Geleia de Frutas Vermelhas" | "Geleia de Morango" | "Geleia de Maracujá";
type Flavor = PuddingFlavor | JellyFlavor;
type SaleFlavor = Flavor | "Chocolate" | "Chocolate 50%" | "Maracujá" | "Ovomaltine" | "Limão Siciliano" | "Frutas Vermelhas" | "Leite Ninho com Frutas Vermelhas" | "Leite Ninho com Morango" | "Leite Ninho com Geleia de Maracujá" | "Combo degustação";
type Sale = { id: string; orderId?: string | null; date: string; flavor: SaleFlavor; ml: number; quantity: number; unitPriceCents: number; observation: string; paymentMethod: PaymentMethod; dueDate: string; createdAt?: string };
type Expense = { id: string; date: string; description: string; amountCents: number; observation: string; createdAt?: string };
type Product = { id: string; flavor: Flavor; ml: number; price: number };
type SaleMode = "retail" | "wholesale";
type CartItem = { key: string; productId: string; mode: SaleMode; quantity: number; unitPriceCents: number };

const puddingFlavorOptions: PuddingFlavor[] = ["Tradicional", "Chocolate 50% cacau", "Café", "Leite Ninho", "Pudim de Leite Ninho com Geleia de Maracujá", "Chocolate 100% cacau", "Pudim de Leite Ninho com Geleia de Frutas Vermelhas", "Pudim de Leite Ninho com Geleia de Morango"];
const jellyFlavorOptions: JellyFlavor[] = ["Geleia de Frutas Vermelhas", "Geleia de Morango", "Geleia de Maracujá"];
const puddingSizes = [150, 250, 500, 1100] as const;
const wholesalePuddingSizes = [150, 250, 500, 1100] as const;
const products: Product[] = [
  ...([
    ["tradicional", "Tradicional", [12, 22, 40, 70]],
    ["chocolate-50", "Chocolate 50% cacau", [14, 26, 47, 82]],
    ["cafe", "Café", [14, 26, 48, 84]],
    ["leite-ninho", "Leite Ninho", [15, 28, 51, 90]],
    ["leite-ninho-geleia-maracuja", "Pudim de Leite Ninho com Geleia de Maracujá", [15, 28, 51, 90]],
    ["chocolate-100", "Chocolate 100% cacau", [16, 30, 55, 97]],
    ["frutas-vermelhas", "Pudim de Leite Ninho com Geleia de Frutas Vermelhas", [20, 34, 59, 100]],
    ["leite-ninho-morango", "Pudim de Leite Ninho com Geleia de Morango", [20, 34, 59, 100]],
  ] as [string, PuddingFlavor, number[]][]).flatMap(([slug, flavor, prices]) => puddingSizes.map((ml, index) => ({ id: `${slug}-${ml}`, flavor, ml, price: prices[index] }))),
  { id: "geleia-frutas-vermelhas", flavor: "Geleia de Frutas Vermelhas" as const, ml: 0, price: 30 },
  { id: "geleia-morango", flavor: "Geleia de Morango" as const, ml: 0, price: 30 },
  { id: "geleia-maracuja", flavor: "Geleia de Maracujá" as const, ml: 0, price: 25 },
];
const chartColors = Array.from({ length: 12 }, (_, index) => `var(--chart-${index + 1})`);
const chartConfig = { value: { label: "Quantidade" } } satisfies ChartConfig;
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function todayLocal() { const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()); const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ""; return `${get("year")}-${get("month")}-${get("day")}`; }
function formatDate(value: string) { return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`)); }
function saleTime(value?: string) { if (!value) return ""; return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(value.replace(" ", "T") + "Z")); }
function weekStart(value: string) { const date = new Date(`${value}T00:00:00Z`); const offset = (date.getUTCDay() + 6) % 7; date.setUTCDate(date.getUTCDate() - offset); return date.toISOString().slice(0, 10); }
function addDays(value: string, days: number) { const date = new Date(`${value}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); }
function unitsForSale(sale: Sale) { return sale.flavor === "Combo degustação" ? sale.quantity * 4 : sale.quantity; }
function flavorsFromCombo(sale: Sale) { const match = sale.observation.match(/Sabores do combo:\s*([^|]+)/i); return match ? match[1].split(",").map((flavor) => flavor.trim()) : []; }
function isJellyFlavor(flavor: string): flavor is JellyFlavor { return jellyFlavorOptions.includes(flavor as JellyFlavor); }
function displayFlavor(flavor: SaleFlavor) { return flavor; }
function productPrice(product: Product, mode: SaleMode) {
  const retailPrice = isJellyFlavor(product.flavor) ? product.price : Math.round(product.price);
  if (mode === "wholesale" && !isJellyFlavor(product.flavor) && product.ml > 80) return retailPrice - 2;
  return retailPrice;
}
function groupOrders(sales: Sale[]) {
  const groups = new Map<string, Sale[]>();
  for (const sale of sales) {
    const key = sale.orderId ?? sale.id;
    groups.set(key, [...(groups.get(key) ?? []), sale]);
  }
  return [...groups.values()].map((order) => order.sort((a, b) => a.id.localeCompare(b.id)));
}

export default function Home() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [pin, setPin] = useState("");
  const [saleDate, setSaleDate] = useState(todayLocal);
  const [expenseDate, setExpenseDate] = useState(todayLocal);
  const [filterDate, setFilterDate] = useState(todayLocal);
  const [historyPeriod, setHistoryPeriod] = useState<"day" | "week" | "month">("day");
  const [summaryPeriod, setSummaryPeriod] = useState<"day" | "week" | "month" | "all">("month");
  const [expensePeriod, setExpensePeriod] = useState<"day" | "week" | "month" | "all">("day");
  const [reportPeriod, setReportPeriod] = useState<"day" | "month" | "year">("month");
  const [reportDate, setReportDate] = useState(todayLocal);
  const [reportYear, setReportYear] = useState(() => todayLocal().slice(0, 4));
  const [saleMode, setSaleMode] = useState<SaleMode>("retail");
  const [productId, setProductId] = useState(products[0].id);
  const [productCategory, setProductCategory] = useState<"puddings" | "jellies">("puddings");
  const [quantity, setQuantity] = useState(1);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [unitPrice, setUnitPrice] = useState(productPrice(products[0], "retail").toFixed(2).replace(".", ","));
  const [paymentMethod, setPaymentMethod] = useState<Exclude<PaymentMethod, "Não informado">>("Pix");
  const [dueDate, setDueDate] = useState("");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseObservation, setExpenseObservation] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingSale, setEditingSale] = useState<{ sale: Sale; orderSize: number } | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const backupInput = useRef<HTMLInputElement>(null);
  const pendingCheckoutId = useRef<string | null>(null);

  const loadAll = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setBusy(true);
      const [salesResponse, expensesResponse] = await Promise.all([fetch("/api/sales", { cache: "no-store" }), fetch("/api/expenses", { cache: "no-store" })]);
      if (salesResponse.status === 401 || expensesResponse.status === 401) { setAuthorized(false); return; }
      if (!salesResponse.ok || !expensesResponse.ok) throw new Error();
      setSales(((await salesResponse.json()) as { sales: Sale[] }).sales);
      setExpenses(((await expensesResponse.json()) as { expenses: Expense[] }).expenses);
      setAuthorized(true);
    } catch { if (!quiet) setNotice("Não foi possível atualizar os dados. Tente novamente."); }
    finally { if (!quiet) setBusy(false); }
  }, []);

  useEffect(() => { void loadAll(); }, [loadAll]);
  useEffect(() => { if (!authorized) return; const interval = window.setInterval(() => void loadAll(true), 5000); return () => window.clearInterval(interval); }, [authorized, loadAll]);
  useEffect(() => {
    const savedTheme = window.localStorage.getItem("pudim-caixa-theme-graphite");
    const preferredTheme = savedTheme === "light" ? "light" : "dark";
    setTheme(preferredTheme);
    document.documentElement.classList.toggle("dark", preferredTheme === "dark");
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    window.localStorage.setItem("pudim-caixa-theme-graphite", nextTheme);
  }

  async function login(event: FormEvent) {
    event.preventDefault(); setBusy(true); setNotice("");
    const response = await fetch("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin }) });
    if (!response.ok) { setNotice("Código incorreto. Confira e tente novamente."); setBusy(false); return; }
    setPin(""); await loadAll();
  }

  async function logout() { await fetch("/api/auth", { method: "DELETE" }); setAuthorized(false); setSales([]); setExpenses([]); }

  const selectedProduct = products.find((product) => product.id === productId) ?? products[0];
  const daySales = useMemo(() => sales.filter((sale) => sale.date === filterDate), [sales, filterDate]);
  const dayExpenses = useMemo(() => expenses.filter((expense) => expense.date === filterDate), [expenses, filterDate]);
  const monthKey = filterDate.slice(0, 7);
  const selectedWeekStart = weekStart(filterDate);
  const monthSales = useMemo(() => sales.filter((sale) => sale.date.startsWith(monthKey)), [sales, monthKey]);
  const monthExpenses = useMemo(() => expenses.filter((expense) => expense.date.startsWith(monthKey)), [expenses, monthKey]);
  const weekSales = useMemo(() => sales.filter((sale) => weekStart(sale.date) === selectedWeekStart), [sales, selectedWeekStart]);
  const weekExpenses = useMemo(() => expenses.filter((expense) => weekStart(expense.date) === selectedWeekStart), [expenses, selectedWeekStart]);
  const historySales = historyPeriod === "month" ? monthSales : historyPeriod === "week" ? weekSales : daySales;
  const historyOrders = useMemo(() => groupOrders(historySales), [historySales]);
  const summarySales = summaryPeriod === "all" ? sales : summaryPeriod === "month" ? monthSales : summaryPeriod === "week" ? weekSales : daySales;
  const summaryExpenses = summaryPeriod === "all" ? expenses : summaryPeriod === "month" ? monthExpenses : summaryPeriod === "week" ? weekExpenses : dayExpenses;
  const periodExpenses = expensePeriod === "all" ? expenses : expensePeriod === "month" ? monthExpenses : expensePeriod === "week" ? weekExpenses : dayExpenses;
  const periodExpenseCents = periodExpenses.reduce((sum, expense) => sum + expense.amountCents, 0);
  const todaySales = sales.filter((sale) => sale.date === todayLocal());
  const todayOrders = groupOrders(todaySales);
  const todayUnits = todaySales.reduce((sum, sale) => sum + unitsForSale(sale), 0);
  const todayRevenueCents = todaySales.reduce((sum, sale) => sum + sale.quantity * sale.unitPriceCents, 0);
  const historyUnits = historySales.reduce((sum, sale) => sum + unitsForSale(sale), 0);
  const historyRevenueCents = historySales.reduce((sum, sale) => sum + sale.quantity * sale.unitPriceCents, 0);
  const summaryOrderCount = groupOrders(summarySales).length;
  const summaryUnits = summarySales.reduce((sum, sale) => sum + unitsForSale(sale), 0);
  const summaryRevenueCents = summarySales.reduce((sum, sale) => sum + sale.quantity * sale.unitPriceCents, 0);
  const summaryExpenseCents = summaryExpenses.reduce((sum, expense) => sum + expense.amountCents, 0);
  const summaryProfitCents = summaryRevenueCents - summaryExpenseCents;
  const summaryMargin = summaryRevenueCents > 0 ? (summaryProfitCents / summaryRevenueCents) * 100 : 0;
  const summaryTicketCents = summaryOrderCount ? summaryRevenueCents / summaryOrderCount : 0;
  const paymentTotals = summarySales.reduce<Record<string, number>>((totals, sale) => { totals[sale.paymentMethod] = (totals[sale.paymentMethod] ?? 0) + sale.quantity * sale.unitPriceCents; return totals; }, {});
  const sizeData = [80, 120, 150, 250, 500, 1100].map((ml) => ({ name: `${ml.toLocaleString("pt-BR")} ml`, value: summarySales.filter((sale) => sale.ml === ml).reduce((sum, sale) => sum + unitsForSale(sale), 0) })).filter((item) => item.value > 0);
  const flavorCounts = new Map<string, number>();
  for (const sale of summarySales) {
    const flavors = sale.flavor === "Combo degustação" ? flavorsFromCombo(sale) : [displayFlavor(sale.flavor)];
    for (const flavor of flavors) flavorCounts.set(flavor, (flavorCounts.get(flavor) ?? 0) + sale.quantity);
  }
  const flavorData = [...flavorCounts].map(([name, value]) => ({ name, value }));
  const paymentData = (["Pix", "Dinheiro", "Cartão", "Fiado"] as const).map((method) => ({ name: method, value: paymentTotals[method] ?? 0 })).filter((item) => item.value > 0);
  const revenueTrend = Object.entries(summarySales.reduce<Record<string, number>>((totals, sale) => { totals[sale.date] = (totals[sale.date] ?? 0) + sale.quantity * sale.unitPriceCents; return totals; }, {})).sort(([dateA], [dateB]) => dateA.localeCompare(dateB)).slice(summaryPeriod === "all" ? -30 : 0).map(([date, value]) => ({ date, label: new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)), value: value / 100 }));
  const parsedPrice = Number(unitPrice.replace(",", "."));
  const formTotal = (Number.isFinite(parsedPrice) ? parsedPrice : 0) * Math.max(quantity || 0, 0);
  const cartTotalCents = cart.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
  const cartQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);

  function chooseProduct(value: string, mode = saleMode) { setProductId(value); const product = products.find((item) => item.id === value); if (product) setUnitPrice(productPrice(product, mode).toFixed(2).replace(".", ",")); }
  function chooseSaleMode(mode: SaleMode) {
    setSaleMode(mode);
    setProductCategory("puddings");
    const firstSize = mode === "wholesale" ? 150 : 80;
    const firstProduct = products.find((item) => item.flavor === "Tradicional" && item.ml === firstSize) ?? products[0];
    chooseProduct(firstProduct.id, mode);
    setQuantity(1);
  }
  function chooseJellies() {
    setSaleMode("retail");
    setProductCategory("jellies");
    chooseProduct(products.find((item) => item.flavor === jellyFlavorOptions[0])?.id ?? products[0].id, "retail");
    setQuantity(1);
  }
  function chooseFlavor(flavor: Flavor) {
    const product = products.find((item) => item.flavor === flavor && (isJellyFlavor(flavor) || item.ml === selectedProduct.ml)) ?? products.find((item) => item.flavor === flavor);
    if (product) chooseProduct(product.id);
  }
  function chooseSize(ml: number) {
    const product = products.find((item) => item.flavor === selectedProduct.flavor && item.ml === ml);
    if (product) chooseProduct(product.id);
  }

  function addToCart() {
    if (!Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(parsedPrice) || parsedPrice < 0) { setNotice("Confira a quantidade e o valor antes de adicionar."); return; }
    const unitPriceCents = Math.round(parsedPrice * 100);
    const mode = isJellyFlavor(selectedProduct.flavor) ? "retail" : saleMode;
    const key = `${selectedProduct.id}:${mode}:${unitPriceCents}`;
    setCart((items) => {
      const existing = items.find((item) => item.key === key);
      return existing ? items.map((item) => item.key === key ? { ...item, quantity: item.quantity + quantity } : item) : [...items, { key, productId: selectedProduct.id, mode, quantity, unitPriceCents }];
    });
    pendingCheckoutId.current = null;
    setQuantity(1);
    setNotice("Item adicionado ao pedido.");
  }

  function changeCartQuantity(key: string, change: number) {
    setCart((items) => items.map((item) => item.key === key ? { ...item, quantity: item.quantity + change } : item).filter((item) => item.quantity > 0));
    pendingCheckoutId.current = null;
  }

  async function addSale(event: FormEvent) {
    event.preventDefault();
    if (!saleDate || cart.length === 0 || (paymentMethod === "Fiado" && (!dueDate || dueDate < saleDate))) { setNotice(paymentMethod === "Fiado" ? "Informe uma data válida para o pagamento do fiado." : "Adicione pelo menos um item ao pedido e confira a data."); return; }
    setBusy(true); setNotice("");
    const orderId = pendingCheckoutId.current ?? crypto.randomUUID();
    pendingCheckoutId.current = orderId;
    try {
      const response = await fetch("/api/sales", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId, date: saleDate, observation: "", paymentMethod, dueDate: paymentMethod === "Fiado" ? dueDate : "", items: cart.map((item, index) => { const product = products.find((candidate) => candidate.id === item.productId)!; return { id: `${orderId}-${index}`, flavor: product.flavor, ml: product.ml, quantity: item.quantity, unitPriceCents: item.unitPriceCents }; }) }) });
      if (!response.ok) throw new Error();
      setFilterDate(saleDate); setCart([]); pendingCheckoutId.current = null; setDueDate(""); setNotice("Pedido completo registrado e sincronizado!"); await loadAll();
    } catch { setNotice("Não foi possível finalizar o pedido. Os itens continuam no carrinho; tente novamente."); setBusy(false); }
  }

  async function addExpense(event: FormEvent) {
    event.preventDefault(); const amount = Number(expenseAmount.replace(",", "."));
    if (!expenseDate || !expenseDescription.trim() || !Number.isFinite(amount) || amount <= 0) { setNotice("Informe a data, a descrição e o valor do gasto."); return; }
    setBusy(true); setNotice("");
    const response = await fetch("/api/expenses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: crypto.randomUUID(), date: expenseDate, description: expenseDescription.trim(), amountCents: Math.round(amount * 100), observation: expenseObservation }) });
    if (!response.ok) { setNotice("Não foi possível registrar o gasto."); setBusy(false); return; }
    setFilterDate(expenseDate); setExpenseDescription(""); setExpenseAmount(""); setExpenseObservation(""); setNotice("Gasto registrado e descontado do lucro!"); await loadAll();
  }

  async function removeItem(endpoint: "sales" | "expenses", id: string, wholeOrder = false) {
    setBusy(true); const response = await fetch(`/api/${endpoint}?${wholeOrder ? "orderId" : "id"}=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (response.ok) { setNotice("Registro excluído."); await loadAll(); } else { setNotice("Não foi possível excluir o registro."); setBusy(false); }
  }

  async function saveSaleEdit(edit: { id: string; flavor: SaleFlavor; ml: number; quantity: number; unitPriceCents: number; paymentMethod: PaymentMethod; dueDate: string }) {
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/sales", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(edit) });
      if (!response.ok) throw new Error((await response.json() as { error?: string }).error ?? "Não foi possível salvar a edição.");
      setEditingSale(null);
      await loadAll();
      setNotice("Venda corrigida e sincronizada nos dois celulares.");
    } catch (error) { const message = error instanceof Error ? error.message : "Não foi possível salvar a edição."; setNotice(message); return message; }
    finally { setBusy(false); }
  }

  async function exportBackup() {
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/backup", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = `backup-pudim-da-lud-${todayLocal()}.json`; anchor.click();
      URL.revokeObjectURL(url);
      setNotice("Backup exportado! Guarde o arquivo em um local seguro.");
    } catch { setNotice("Não foi possível exportar o backup."); }
    finally { setBusy(false); }
  }

  async function exportSalesPdf() {
    const reportWindow = window.open("", "_blank");
    if (!reportWindow) { setNotice("Permita a abertura de uma nova janela para visualizar o PDF."); return; }
    reportWindow.document.write("<title>Gerando relatório...</title><p style='font-family:Arial;padding:24px'>Gerando relatório de vendas...</p>");
    setBusy(true); setNotice("");
    try {
      const { jsPDF } = await import("jspdf");
      const selectedSales = sales.filter((sale) => reportPeriod === "day" ? sale.date === reportDate : reportPeriod === "month" ? sale.date.startsWith(reportDate.slice(0, 7)) : sale.date.startsWith(reportYear));
      const selectedOrders = groupOrders(selectedSales);
      const reportUnits = selectedSales.reduce((sum, sale) => sum + unitsForSale(sale), 0);
      const reportRevenueCents = selectedSales.reduce((sum, sale) => sum + sale.quantity * sale.unitPriceCents, 0);
      const reportPayments = selectedSales.reduce<Record<string, number>>((totals, sale) => { totals[sale.paymentMethod] = (totals[sale.paymentMethod] ?? 0) + sale.quantity * sale.unitPriceCents; return totals; }, {});
      const periodLabel = reportPeriod === "day" ? formatDate(reportDate) : reportPeriod === "month" ? new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${reportDate.slice(0, 7)}-01T00:00:00Z`)) : reportYear;
      const filePeriod = reportPeriod === "day" ? reportDate : reportPeriod === "month" ? reportDate.slice(0, 7) : reportYear;
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;
      let y = 18;
      const ensureSpace = (height: number) => { if (y + height > pageHeight - 16) { doc.addPage(); y = 18; } };
      const productLabel = (sale: Sale) => sale.flavor === "Combo degustação" ? "Combo degustação" : isJellyFlavor(sale.flavor) ? `${sale.flavor} · 1 pote` : `${sale.ml.toLocaleString("pt-BR")} ml · ${displayFlavor(sale.flavor)}`;

      doc.setProperties({ title: `Relatório de vendas - ${periodLabel}`, subject: "Relatório de vendas do Pudim da Lud", author: "Pudim da Lud" });
      doc.setFillColor(124, 45, 18); doc.roundedRect(margin, y, pageWidth - margin * 2, 27, 3, 3, "F");
      doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text("Pudim da Lud", margin + 6, y + 10);
      doc.setFontSize(11); doc.text("Relatório de vendas", margin + 6, y + 18); doc.setFont("helvetica", "normal"); doc.text(periodLabel, pageWidth - margin - 6, y + 18, { align: "right" });
      y += 34; doc.setTextColor(50, 40, 35);
      doc.setFillColor(255, 248, 235); doc.roundedRect(margin, y, pageWidth - margin * 2, 24, 3, 3, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.text("Produtos vendidos", margin + 6, y + 7); doc.text("Vendas realizadas", margin + 64, y + 7); doc.text("Faturamento", margin + 124, y + 7);
      doc.setFontSize(14); doc.setTextColor(124, 45, 18); doc.text(String(reportUnits), margin + 6, y + 17); doc.text(String(selectedOrders.length), margin + 64, y + 17); doc.text(money.format(reportRevenueCents / 100), margin + 124, y + 17);
      y += 31; doc.setTextColor(50, 40, 35); doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.text("Fechamento por pagamento", margin, y); y += 7;
      doc.setFontSize(9); doc.setFont("helvetica", "normal");
      (["Pix", "Dinheiro", "Cartão", "Fiado"] as const).forEach((method, index) => { const x = margin + index * 45; doc.setFillColor(250, 241, 225); doc.roundedRect(x, y, 41, 13, 2, 2, "F"); doc.text(method, x + 3, y + 5); doc.setFont("helvetica", "bold"); doc.text(money.format((reportPayments[method] ?? 0) / 100), x + 3, y + 10); doc.setFont("helvetica", "normal"); });
      y += 22; doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.text("Detalhamento das vendas", margin, y); y += 7;
      if (selectedSales.length === 0) { doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text("Nenhuma venda registrada no período selecionado.", margin, y); y += 8; }
      selectedOrders.forEach((order) => {
        const first = order[0];
        const observationLines = first.observation ? doc.splitTextToSize(`Obs.: ${first.observation}`, pageWidth - margin * 2 - 8) as string[] : [];
        const blockHeight = 14 + order.length * 6 + observationLines.length * 4;
        ensureSpace(blockHeight);
        doc.setFillColor(255, 252, 247); doc.setDrawColor(234, 210, 180); doc.roundedRect(margin, y, pageWidth - margin * 2, blockHeight - 2, 2, 2, "FD");
        doc.setTextColor(70, 55, 45); doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.text(`${formatDate(first.date)} ${saleTime(first.createdAt)}`.trim(), margin + 4, y + 6); doc.text(`${first.paymentMethod} · ${order.length} ${order.length === 1 ? "modelo" : "modelos"}`, margin + 65, y + 6);
        order.forEach((sale, index) => { const lineY = y + 12 + index * 6; doc.setFont("helvetica", "normal"); doc.setTextColor(70, 55, 45); doc.text(`${sale.quantity} × ${productLabel(sale)} · ${money.format(sale.unitPriceCents / 100)}`, margin + 4, lineY); doc.setFont("helvetica", "bold"); doc.setTextColor(124, 45, 18); doc.text(money.format(sale.quantity * sale.unitPriceCents / 100), pageWidth - margin - 4, lineY, { align: "right" }); });
        if (observationLines.length) { doc.setFont("helvetica", "italic"); doc.setTextColor(100, 90, 80); doc.text(observationLines, margin + 4, y + 12 + order.length * 6); }
        y += blockHeight + 2;
      });
      const pageCount = doc.getNumberOfPages();
      for (let page = 1; page <= pageCount; page += 1) { doc.setPage(page); doc.setTextColor(130, 120, 110); doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.text(`Gerado em ${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date())}`, margin, pageHeight - 7); doc.text(`Página ${page} de ${pageCount}`, pageWidth - margin, pageHeight - 7, { align: "right" }); }
      const blobUrl = URL.createObjectURL(doc.output("blob"));
      reportWindow.location.href = blobUrl;
      reportWindow.document.title = `relatorio-vendas-${filePeriod}.pdf`;
      setNotice("PDF aberto. Use o botão de baixar ou compartilhar do visualizador.");
    } catch { reportWindow.close(); setNotice("Não foi possível gerar o relatório em PDF."); }
    finally { setBusy(false); }
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true); setNotice("");
    try {
      const backup = JSON.parse(await file.text());
      const response = await fetch("/api/backup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(backup) });
      const result = await response.json() as { imported?: number; error?: string };
      if (!response.ok) throw new Error(result.error);
      await loadAll();
      setNotice(`${result.imported ?? 0} registros importados. Os registros repetidos foram ignorados.`);
    } catch { setNotice("Arquivo de backup inválido ou não foi possível importar."); setBusy(false); }
  }

  if (authorized === null) return <main className="grid min-h-screen place-items-center"><RefreshCw className="size-8 animate-spin text-amber-800" /></main>;
  if (!authorized) return <Login pin={pin} busy={busy} notice={notice} setPin={setPin} login={login} theme={theme} toggleTheme={toggleTheme} />;

  return (
    <main className="min-h-screen px-3 py-4 pb-28 sm:px-6 sm:py-7 sm:pb-28"><div className="mx-auto max-w-4xl">
      <header className="app-header mb-4"><img src="/logo-pudim-da-lud.jpeg" alt="Pudim da Lud" className="size-20 rounded-full border-2 border-amber-100 object-cover shadow-md" /><div className="min-w-0 flex-1"><p className="text-xs font-extrabold uppercase tracking-[.18em] text-amber-200">Pudim da Lud</p><h1 className="text-2xl font-black text-white">Caixa compartilhado</h1><div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-amber-100"><Cloud className="size-3.5" /> Dados sincronizados</div></div><div className="flex items-center gap-1"><Button variant="ghost" size="icon" onClick={toggleTheme} className="theme-switch text-white hover:bg-white/15 hover:text-white" aria-label={theme === "light" ? "Ativar tema escuro" : "Ativar tema claro"} title={theme === "light" ? "Tema escuro" : "Tema claro"}>{theme === "light" ? <Moon /> : <Sun />}</Button><Button variant="ghost" size="icon" onClick={logout} className="text-white hover:bg-white/15 hover:text-white" aria-label="Sair"><LogOut /></Button></div></header>

      <Tabs defaultValue="sell" className="gap-4">
        <TabsContent value="sell" className="space-y-4">
          <SectionTitle icon={<ShoppingBag />} title="Nova venda" />
          <section className="content-card">
            <form onSubmit={addSale} className="grid gap-4 sm:grid-cols-2">
              <label className="field-label sm:col-span-2">Data<Input type="date" value={saleDate} onChange={(e) => { pendingCheckoutId.current = null; setSaleDate(e.target.value); }} className="field-control" required /></label>
              <fieldset className="grid gap-3 sm:col-span-2">
                <legend className="field-label mb-2">Tipo de venda</legend>
                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-amber-50 p-1.5 dark:bg-stone-900">
                  <button type="button" aria-pressed={saleMode === "retail" && productCategory === "puddings"} onClick={() => chooseSaleMode("retail")} className={`min-h-12 rounded-xl px-1.5 py-2.5 text-sm font-extrabold transition active:scale-[.98] ${saleMode === "retail" && productCategory === "puddings" ? "bg-amber-800 text-white shadow-sm" : "text-stone-700 hover:bg-amber-100 dark:text-stone-200 dark:hover:bg-stone-800"}`}>Varejo</button>
                  <button type="button" aria-pressed={saleMode === "wholesale"} onClick={() => chooseSaleMode("wholesale")} className={`min-h-12 rounded-xl px-3 py-2.5 text-sm font-extrabold transition active:scale-[.98] ${saleMode === "wholesale" ? "bg-amber-800 text-white shadow-sm" : "text-stone-700 hover:bg-amber-100 dark:text-stone-200 dark:hover:bg-stone-800"}`}>Atacado</button>
                  <button type="button" aria-pressed={productCategory === "jellies"} onClick={chooseJellies} className={`min-h-12 rounded-xl px-1.5 py-2.5 text-sm font-extrabold transition active:scale-[.98] ${productCategory === "jellies" ? "bg-rose-800 text-white shadow-sm" : "text-stone-700 hover:bg-rose-100 dark:text-stone-200 dark:hover:bg-stone-800"}`}>Geleias</button>
                </div>
                <p className="sale-mode-note">{productCategory === "jellies" ? "Geleias: escolha o sabor e informe a quantidade." : saleMode === "wholesale" ? "Atacado: tamanhos a partir de 150 ml e R$ 2,00 de desconto por unidade." : "Varejo: catálogo completo com preços arredondados."}</p>
              </fieldset>
              <fieldset className="grid gap-3 sm:col-span-2">
                <legend className="field-label mb-2">Escolha o {productCategory === "jellies" ? "sabor da geleia" : "sabor do pudim"}</legend>
                <select aria-label={productCategory === "jellies" ? "Sabor da geleia" : "Sabor do pudim"} className="field-control w-full px-3 sm:hidden" value={selectedProduct.flavor} onChange={(event) => chooseFlavor(event.target.value as Flavor)}>
                  {(productCategory === "jellies" ? jellyFlavorOptions : puddingFlavorOptions).map((flavor) => <option key={flavor} value={flavor}>{flavor}</option>)}
                </select>
                <div className="hidden gap-2 sm:grid sm:grid-cols-3">
                  {(productCategory === "jellies" ? jellyFlavorOptions : puddingFlavorOptions).map((flavor) => {
                    const active = selectedProduct.flavor === flavor;
                    return <button key={flavor} type="button" aria-pressed={active} onClick={() => chooseFlavor(flavor)} className={`min-h-12 rounded-xl border px-3 py-2.5 text-sm font-extrabold transition active:scale-[.98] ${active ? "border-amber-800 bg-amber-800 text-white shadow-sm" : "border-amber-200 bg-[#fffdf9] text-stone-700 hover:bg-amber-50"}`}>{flavor}</button>;
                  })}
                </div>
              </fieldset>
              {!isJellyFlavor(selectedProduct.flavor) ? <fieldset className="grid gap-3 sm:col-span-2">
                <legend className="field-label mb-2">Escolha o tamanho</legend>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {(saleMode === "wholesale" ? wholesalePuddingSizes : puddingSizes).filter((ml) => products.some((item) => item.flavor === selectedProduct.flavor && item.ml === ml)).map((ml) => {
                    const product = products.find((item) => item.flavor === selectedProduct.flavor && item.ml === ml);
                    const active = selectedProduct.ml === ml;
                    return <button key={ml} type="button" aria-pressed={active} onClick={() => chooseSize(ml)} className={`min-h-14 rounded-xl border px-2 py-2 text-center transition active:scale-[.97] ${active ? "border-amber-800 bg-amber-800 text-white shadow-sm" : "border-amber-200 bg-[#fffdf9] text-stone-700 hover:bg-amber-50"}`}><strong className="block text-sm">{ml.toLocaleString("pt-BR")} ml</strong><span className={`size-price block text-xs font-semibold ${active ? "size-price-active" : ""}`}>{product ? money.format(productPrice(product, saleMode)) : ""}</span></button>;
                  })}
                </div>
              </fieldset> : <div className="jelly-summary rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-center sm:col-span-2"><strong className="block text-rose-900">{selectedProduct.flavor}</strong><span className="text-sm font-semibold text-rose-700">1 pote · {money.format(selectedProduct.price)}</span></div>}
              <label className="field-label">Quantidade<div className="flex h-12 items-center overflow-hidden rounded-xl border border-amber-200 bg-white"><button type="button" disabled={quantity <= 1} className="h-full w-14 bg-amber-50 text-2xl font-bold text-amber-900 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button><span className="flex-1 text-center text-xl font-black">{quantity}</span><button type="button" className="h-full w-14 bg-amber-800 text-2xl font-bold text-white" onClick={() => setQuantity((value) => value + 1)}>+</button></div></label>
              <label className="field-label">Valor unitário<Input inputMode="decimal" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} className="field-control text-center font-bold" required /></label>
              <Button type="button" variant="outline" className="h-12 border-amber-800 font-extrabold text-amber-900 sm:col-span-2" onClick={addToCart} disabled={busy}><Plus /> Adicionar ao pedido · {money.format(formTotal)}</Button>
              <section className="cart-panel sm:col-span-2" aria-label="Itens do pedido">
                <div className="flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-base font-black"><ShoppingBag className="size-5" /> Pedido · {cartQuantity} {cartQuantity === 1 ? "item" : "itens"}</h3><strong className="text-lg">{money.format(cartTotalCents / 100)}</strong></div>
                {cart.length === 0 ? <p className="mt-3 text-sm opacity-75">Escolha um produto e toque em “Adicionar ao pedido”. Você pode misturar sabores, tamanhos e geleias.</p> : <div className="mt-3 grid gap-2">{cart.map((item) => { const product = products.find((candidate) => candidate.id === item.productId)!; return <div key={item.key} className="cart-line"><div className="min-w-0 flex-1"><strong className="block text-sm">{product.flavor}{product.ml ? ` · ${product.ml.toLocaleString("pt-BR")} ml` : " · 1 pote"}</strong><span className="text-xs opacity-75">{item.mode === "wholesale" ? "Atacado" : "Varejo"} · {money.format(item.unitPriceCents / 100)} cada</span></div><div className="flex shrink-0 items-center gap-1"><button type="button" aria-label={`Diminuir ${product.flavor}`} onClick={() => changeCartQuantity(item.key, -1)}>−</button><span className="w-6 text-center font-bold">{item.quantity}</span><button type="button" aria-label={`Aumentar ${product.flavor}`} onClick={() => changeCartQuantity(item.key, 1)}>+</button></div><strong className="w-20 shrink-0 text-right text-sm">{money.format(item.quantity * item.unitPriceCents / 100)}</strong></div>; })}</div>}
              </section>
              <label className="field-label">Forma de pagamento<Select value={paymentMethod} onValueChange={(value) => { pendingCheckoutId.current = null; setPaymentMethod(value as Exclude<PaymentMethod, "Não informado">); if (value !== "Fiado") setDueDate(""); }}><SelectTrigger className="field-control w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Pix">Pix</SelectItem><SelectItem value="Dinheiro">Dinheiro</SelectItem><SelectItem value="Cartão">Cartão</SelectItem><SelectItem value="Fiado">Fiado</SelectItem></SelectContent></Select></label>
              {paymentMethod === "Fiado" && <label className="field-label">Pagar quando?<Input type="date" min={saleDate} value={dueDate} onChange={(e) => { pendingCheckoutId.current = null; setDueDate(e.target.value); }} className="field-control" required /></label>}
              <div className="total-box sm:col-span-2"><span><b>Total do pedido</b><small className="mt-0.5 block font-semibold opacity-75">{cartQuantity} {cartQuantity === 1 ? "produto" : "produtos"}</small></span><strong>{money.format(cartTotalCents / 100)}</strong></div>
              <Button type="submit" className="add-button sm:col-span-2" disabled={busy || cart.length === 0}><ShoppingBag /> {busy ? "Salvando..." : "Finalizar venda completa"}</Button>
            </form>
          </section>
          <section className="content-card"><p className="eyebrow">Vendas hoje</p><div className="grid grid-cols-3 divide-x divide-amber-100 text-center"><MiniMetric label="Produtos vendidos" value={todayUnits.toString()} /><MiniMetric label="Vendas realizadas" value={todayOrders.length.toString()} /><MiniMetric label="Faturamento" value={money.format(todayRevenueCents / 100)} /></div></section>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <SectionTitle icon={<History />} title="Histórico de vendas" />
          <PeriodToggle options={[{ value: "day", label: "Dia" }, { value: "week", label: "Semana" }, { value: "month", label: "Mês" }]} value={historyPeriod} onChange={(value) => setHistoryPeriod(value as "day" | "week" | "month")} />
          <DatePicker value={filterDate} onChange={setFilterDate} onRefresh={() => loadAll()} busy={busy} mode={historyPeriod} />
          {historyPeriod === "week" && <p className="text-center text-xs font-semibold text-stone-500">Semana de {formatDate(selectedWeekStart)} a {formatDate(addDays(selectedWeekStart, 6))}</p>}
          <section className="space-y-3">{historyOrders.length === 0 ? <EmptyState icon="🍮" text={historyPeriod === "month" ? "Nenhuma venda registrada neste mês." : historyPeriod === "week" ? "Nenhuma venda registrada nesta semana." : "Nenhuma venda registrada nesta data."} /> : historyOrders.map((order) => order.length === 1 ? <SaleCard key={order[0].id} sale={order[0]} showDate={historyPeriod !== "day"} onEdit={() => setEditingSale({ sale: order[0], orderSize: 1 })} onDelete={() => removeItem("sales", order[0].id)} /> : <OrderCard key={order[0].orderId} items={order} showDate={historyPeriod !== "day"} onEdit={(sale) => setEditingSale({ sale, orderSize: order.length })} onDelete={() => removeItem("sales", order[0].orderId!, true)} />)}</section>
          <section className="total-day"><div><span>Total {historyPeriod === "month" ? "do mês" : historyPeriod === "week" ? "da semana" : "do dia"}</span><small>{historyOrders.length} vendas · {historyUnits} produtos</small></div><strong>{money.format(historyRevenueCents / 100)}</strong></section>
        </TabsContent>

        <TabsContent value="summary" className="dashboard-view space-y-4">
          <section className="dashboard-hero">
            <div><p>Pudim da Lud</p><h2>Visão geral do caixa</h2><span>Acompanhe vendas, gastos e resultados em um só lugar.</span></div>
            <span className="dashboard-hero-icon"><BarChart3 /></span>
          </section>
          <PeriodToggle options={[{ value: "day", label: "Dia" }, { value: "week", label: "Semana" }, { value: "month", label: "Mês" }, { value: "all", label: "Geral" }]} value={summaryPeriod} onChange={(value) => setSummaryPeriod(value as "day" | "week" | "month" | "all")} />
          {summaryPeriod !== "all" && <DatePicker value={filterDate} onChange={setFilterDate} onRefresh={() => loadAll()} busy={busy} mode={summaryPeriod} />}
          {summaryPeriod === "week" && <p className="dashboard-period-note">Semana de {formatDate(selectedWeekStart)} a {formatDate(addDays(selectedWeekStart, 6))}</p>}
          <section className="dashboard-metrics">
            <DashboardMetric icon={<CircleDollarSign />} label="Faturamento" value={money.format(summaryRevenueCents / 100)} tone="blue" />
            <DashboardMetric icon={<ShoppingBag />} label="Vendas realizadas" value={summaryOrderCount.toString()} tone="green" />
            <DashboardMetric icon={<PackageCheck />} label="Produtos vendidos" value={summaryUnits.toString()} tone="purple" />
            <DashboardMetric icon={<WalletCards />} label="Gastos" value={money.format(summaryExpenseCents / 100)} tone="red" />
            <DashboardMetric icon={<ReceiptText />} label="Ticket médio" value={money.format(summaryTicketCents / 100)} tone="gold" />
            <DashboardMetric icon={<TrendingUp />} label="Margem de lucro" value={`${summaryMargin.toFixed(1).replace(".", ",")}%`} tone={summaryProfitCents >= 0 ? "green" : "red"} />
          </section>
          <section className="dashboard-profit-card">
            <p className="eyebrow">Resultado {summaryPeriod === "month" ? "do mês" : summaryPeriod === "week" ? "da semana" : summaryPeriod === "day" ? "do dia" : "geral"}</p>
            <div className="dashboard-result-grid">
              <ResultCard label="Total vendido" value={money.format(summaryRevenueCents / 100)} />
              <ResultCard label="Gastos" value={money.format(summaryExpenseCents / 100)} good={false} />
              <ResultCard label="Lucro líquido" value={money.format(summaryProfitCents / 100)} good={summaryProfitCents >= 0} />
            </div>
          </section>
          <SalesTrendCard data={revenueTrend} />
          <div className="dashboard-chart-grid"><DonutCard title="Vendas por tamanho" data={sizeData} /><DonutCard title="Vendas por sabor" data={flavorData} /></div>
          <div className="dashboard-chart-grid">
            <DonutCard title="Vendas por pagamento" data={paymentData} valueFormatter={(value) => money.format(value / 100)} />
            <section className="content-card payment-summary"><h3>Fechamento por pagamento</h3><div className="grid grid-cols-2 gap-2">{(["Pix", "Dinheiro", "Cartão", "Fiado"] as const).map((method, index) => <div key={method} className="payment-tile"><i style={{ background: chartColors[index] }} /><span>{method}</span><strong>{money.format((paymentTotals[method] ?? 0) / 100)}</strong></div>)}</div></section>
          </div>
          <section className="content-card">
            <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-900"><FileText className="size-5" /></span><div><h3 className="text-sm font-extrabold uppercase text-amber-900">Relatório de vendas</h3><p className="mt-1 text-sm text-stone-500">Escolha o período para abrir o PDF e depois baixar ou compartilhar.</p></div></div>
            <div className="mt-4"><PeriodToggle options={[{ value: "day", label: "Dia" }, { value: "month", label: "Mês" }, { value: "year", label: "Ano" }]} value={reportPeriod} onChange={(value) => setReportPeriod(value as "day" | "month" | "year")} /></div>
            <label className="field-label mt-4">{reportPeriod === "day" ? "Escolha o dia" : reportPeriod === "month" ? "Escolha o mês" : "Informe o ano"}
              {reportPeriod === "day" ? <Input type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)} className="field-control" /> : reportPeriod === "month" ? <Input type="month" value={reportDate.slice(0, 7)} onChange={(event) => setReportDate(`${event.target.value}-01`)} className="field-control" /> : <Input type="number" min="2000" max="2100" inputMode="numeric" value={reportYear} onChange={(event) => setReportYear(event.target.value.slice(0, 4))} className="field-control" />}
            </label>
            <Button type="button" className="add-button mt-4 w-full" onClick={exportSalesPdf} disabled={busy || (reportPeriod === "year" && reportYear.length !== 4)}><FileText /> {busy ? "Gerando..." : "Exportar PDF"}</Button>
          </section>
          <section className="content-card"><h3 className="text-sm font-extrabold uppercase text-amber-900">Backup dos dados</h3><p className="mt-1 text-sm text-stone-500">Salve todas as vendas e os gastos ou restaure um arquivo anterior.</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><Button type="button" variant="outline" className="h-12 rounded-xl border-amber-800 text-amber-900" onClick={exportBackup} disabled={busy}><Download /> Exportar backup</Button><Button type="button" variant="outline" className="h-12 rounded-xl border-amber-800 text-amber-900" onClick={() => backupInput.current?.click()} disabled={busy}><Upload /> Importar backup</Button><input ref={backupInput} type="file" accept="application/json,.json" onChange={importBackup} className="hidden" /></div><p className="mt-3 text-xs text-stone-500">A importação não apaga seus dados atuais e não duplica registros já existentes.</p></section>
        </TabsContent>

        <TabsContent value="expenses" className="space-y-4">
          <SectionTitle icon={<BanknoteArrowDown />} title="Gastos" />
          <section className="content-card"><form onSubmit={addExpense} className="grid gap-4 sm:grid-cols-2"><label className="field-label">Data<Input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className="field-control" required /></label><label className="field-label">Valor gasto<Input inputMode="decimal" value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} placeholder="0,00" className="field-control" required /></label><label className="field-label sm:col-span-2">Descrição<Input value={expenseDescription} maxLength={100} onChange={(e) => setExpenseDescription(e.target.value)} placeholder="Ex.: Leite condensado" className="field-control" required /></label><label className="field-label sm:col-span-2">Observação (opcional)<Textarea value={expenseObservation} maxLength={300} onChange={(e) => setExpenseObservation(e.target.value)} placeholder="Ex.: Compra no atacado" className="min-h-20 rounded-xl bg-[#fffdf9] text-base" /></label><Button type="submit" className="add-button sm:col-span-2" disabled={busy}><Plus /> {busy ? "Salvando..." : "Registrar gasto"}</Button></form></section>
          <PeriodToggle options={[{ value: "day", label: "Dia" }, { value: "week", label: "Semana" }, { value: "month", label: "Mês" }, { value: "all", label: "Geral" }]} value={expensePeriod} onChange={(value) => setExpensePeriod(value as "day" | "week" | "month" | "all")} />
          {expensePeriod !== "all" && <DatePicker value={filterDate} onChange={setFilterDate} onRefresh={() => loadAll()} busy={busy} mode={expensePeriod} />}
          {expensePeriod === "week" && <p className="text-center text-xs font-semibold text-stone-500">Semana de {formatDate(selectedWeekStart)} a {formatDate(addDays(selectedWeekStart, 6))}</p>}
          <section className="space-y-3">{periodExpenses.length === 0 ? <EmptyState icon="🧾" text={expensePeriod === "all" ? "Nenhum gasto registrado." : expensePeriod === "month" ? "Nenhum gasto registrado neste mês." : expensePeriod === "week" ? "Nenhum gasto registrado nesta semana." : "Nenhum gasto registrado nesta data."} /> : periodExpenses.map((expense) => <ExpenseCard key={expense.id} expense={expense} showDate={expensePeriod !== "day"} onDelete={() => removeItem("expenses", expense.id)} />)}</section>
          <section className="total-day expense-total"><div><span>Total gasto {expensePeriod === "all" ? "geral" : expensePeriod === "month" ? "no mês" : expensePeriod === "week" ? "na semana" : "no dia"}</span><small>{periodExpenses.length} lançamentos</small></div><strong>{money.format(periodExpenseCents / 100)}</strong></section>
        </TabsContent>

        <TabsList className="bottom-nav"><TabsTrigger value="sell"><ShoppingBag /><span>Vender</span></TabsTrigger><TabsTrigger value="history"><History /><span>Histórico</span></TabsTrigger><TabsTrigger value="summary"><BarChart3 /><span>Resumo</span></TabsTrigger><TabsTrigger value="expenses"><WalletCards /><span>Gastos</span></TabsTrigger></TabsList>
      </Tabs>
      {editingSale && <EditSaleDialog key={editingSale.sale.id} sale={editingSale.sale} orderSize={editingSale.orderSize} busy={busy} onClose={() => setEditingSale(null)} onSave={saveSaleEdit} />}
      {notice && <p className="fixed bottom-24 left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 rounded-xl bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-900 shadow-xl" role="status">{notice}</p>}
    </div></main>
  );
}

function Login({ pin, busy, notice, setPin, login, theme, toggleTheme }: { pin: string; busy: boolean; notice: string; setPin: (value: string) => void; login: (event: FormEvent) => void; theme: "light" | "dark"; toggleTheme: () => void }) {
  return <main className="relative grid min-h-screen place-items-center px-4 py-8"><Button type="button" variant="outline" size="sm" onClick={toggleTheme} className="theme-toggle absolute right-4 top-4 gap-2" aria-label={theme === "light" ? "Ativar tema escuro" : "Ativar tema claro"}>{theme === "light" ? <Moon /> : <Sun />}<span>{theme === "light" ? "Escuro" : "Claro"}</span></Button><section className="content-card w-full max-w-md text-center"><img src="/logo-pudim-da-lud.jpeg" alt="Logo Pudim da Lud" className="mx-auto mb-5 size-36 rounded-full border-4 border-amber-100 object-cover shadow-lg" /><p className="eyebrow">Pudim da Lud</p><h1 className="text-3xl font-black">Caixa compartilhado</h1><p className="mt-2 text-sm text-stone-600">Digite o código para acessar.</p><form onSubmit={login} className="mt-7 grid gap-3"><Input type="password" inputMode="numeric" pattern="[0-9]*" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="Código de 4 dígitos" className="field-control text-center tracking-[.45em]" autoFocus required /><Button type="submit" className="add-button" disabled={busy || pin.length !== 4}>{busy ? "Entrando..." : "Acessar o caixa"}</Button></form>{notice && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{notice}</p>}</section></main>;
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) { return <div className="section-title"><span>{icon}</span><h2>{title}</h2></div>; }
function PeriodToggle({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (value: string) => void }) { return <div className="period-toggle">{options.map((option) => <button key={option.value} type="button" className={value === option.value ? "active" : ""} onClick={() => onChange(option.value)}>{option.label}</button>)}</div>; }
function DatePicker({ value, onChange, onRefresh, busy, mode = "day" }: { value: string; onChange: (value: string) => void; onRefresh: () => void; busy: boolean; mode?: "day" | "week" | "month" }) { return <div className="content-card flex items-end gap-2 p-3"><label className="field-label flex-1">{mode === "month" ? "Mês" : mode === "week" ? "Escolha um dia da semana" : "Data"}<Input type={mode === "month" ? "month" : "date"} value={mode === "month" ? value.slice(0, 7) : value} onChange={(e) => onChange(mode === "month" ? `${e.target.value}-01` : e.target.value)} className="field-control" /></label><Button variant="outline" size="icon-lg" onClick={onRefresh} disabled={busy}><RefreshCw className={busy ? "animate-spin" : ""} /></Button></div>; }
function MiniMetric({ label, value }: { label: string; value: string }) { return <div className="px-1 py-3"><span className="block text-[11px] font-semibold text-stone-500">{label}</span><strong className="mt-1 block text-base text-stone-900 sm:text-xl">{value}</strong></div>; }
function DashboardMetric({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: "blue" | "purple" | "gold" | "green" | "red" }) { return <article className={`dashboard-metric dashboard-metric-${tone}`}><span className="dashboard-metric-icon">{icon}</span><span>{label}</span><strong>{value}</strong></article>; }
function ResultCard({ label, value, good }: { label: string; value: string; good?: boolean }) { return <article className={`dashboard-result ${good === false ? "negative" : good ? "positive" : ""}`}><span>{label}</span><strong>{value}</strong></article>; }

function SalesTrendCard({ data }: { data: { date: string; label: string; value: number }[] }) {
  return <section className="content-card dashboard-chart-card"><div className="dashboard-card-heading"><div><p>Desempenho</p><h3>Faturamento por dia</h3></div><TrendingUp /></div>{data.length === 0 ? <p className="dashboard-empty">Sem vendas neste período.</p> : <ChartContainer config={{ value: { label: "Faturamento", color: "var(--chart-trend)" } }} className="mt-4 h-64 w-full"><AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}><defs><linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="var(--chart-trend)" stopOpacity={0.5} /><stop offset="95%" stopColor="var(--chart-trend)" stopOpacity={0.02} /></linearGradient></defs><CartesianGrid vertical={false} stroke="rgba(255,140,0,.16)" /><XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={18} /><YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(value) => `R$ ${value}`} /><ChartTooltip content={<ChartTooltipContent />} /><Area type="monotone" dataKey="value" stroke="var(--chart-trend)" strokeWidth={3} fill="url(#revenueGradient)" /></AreaChart></ChartContainer>}</section>;
}

function DonutCard({ title, data, valueFormatter = (value) => value.toString() }: { title: string; data: { name: string; value: number }[]; valueFormatter?: (value: number) => string }) {
  return <section className="content-card dashboard-chart-card"><div className="dashboard-card-heading"><div><p>Análise</p><h3>{title}</h3></div><BarChart3 /></div>{data.length === 0 ? <p className="dashboard-empty">Sem vendas neste período.</p> : <div className="grid items-center gap-2 sm:grid-cols-[.9fr_1.1fr]"><ChartContainer config={chartConfig} className="mx-auto h-52 w-full max-w-xs"><PieChart><ChartTooltip content={<ChartTooltipContent hideLabel />} /><Pie data={data} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={3} stroke="transparent">{data.map((item, index) => <Cell key={item.name} fill={chartColors[index % chartColors.length]} />)}</Pie></PieChart></ChartContainer><div className="dashboard-legend">{data.map((item, index) => <div key={item.name}><span><i style={{ background: chartColors[index % chartColors.length] }} />{item.name}</span><strong>{valueFormatter(item.value)}</strong></div>)}</div></div>}</section>;
}

function EditSaleDialog({ sale, orderSize, busy, onClose, onSave }: {
  sale: Sale; orderSize: number; busy: boolean; onClose: () => void;
  onSave: (edit: { id: string; flavor: SaleFlavor; ml: number; quantity: number; unitPriceCents: number; paymentMethod: PaymentMethod; dueDate: string }) => Promise<string | undefined>;
}) {
  const [flavor, setFlavor] = useState<SaleFlavor>(sale.flavor);
  const [ml, setMl] = useState(sale.ml);
  const [quantity, setQuantity] = useState(sale.quantity);
  const [price, setPrice] = useState((sale.unitPriceCents / 100).toFixed(2).replace(".", ","));
  const [payment, setPayment] = useState<PaymentMethod>(sale.paymentMethod);
  const [dueDate, setDueDate] = useState(sale.dueDate ?? "");
  const [error, setError] = useState("");
  const originalProduct = products.find((product) => product.flavor === sale.flavor && product.ml === sale.ml);
  const mode: SaleMode = originalProduct && sale.unitPriceCents === Math.round(productPrice(originalProduct, "wholesale") * 100) && productPrice(originalProduct, "wholesale") !== productPrice(originalProduct, "retail") ? "wholesale" : "retail";
  const currentProducts = products.filter((product) => product.flavor === flavor);
  const isLegacy = currentProducts.length === 0;
  const flavors = [...puddingFlavorOptions, ...jellyFlavorOptions];

  function selectFlavor(next: SaleFlavor) {
    setFlavor(next);
    const product = products.find((item) => item.flavor === next && item.ml === ml) ?? products.find((item) => item.flavor === next);
    if (product) { setMl(product.ml); setPrice(productPrice(product, mode).toFixed(2).replace(".", ",")); }
    setError("");
  }

  function selectSize(next: number) {
    const product = currentProducts.find((item) => item.ml === next);
    if (product) { setMl(next); setPrice(productPrice(product, mode).toFixed(2).replace(".", ",")); }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = Number(price.replace(",", "."));
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000 || !Number.isFinite(parsed) || parsed < 0 || parsed > 1000000 || (payment === "Fiado" && (!dueDate || dueDate < sale.date))) {
      setError("Confira quantidade, valor e data de pagamento do fiado."); return;
    }
    void onSave({ id: sale.id, flavor, ml, quantity, unitPriceCents: Math.round(parsed * 100), paymentMethod: payment, dueDate: payment === "Fiado" ? dueDate : "" }).then((message) => { if (message) setError(message); });
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}><DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl bg-card text-foreground"><DialogHeader><DialogTitle>Editar venda</DialogTitle><DialogDescription>Corrija este item sem apagar o registro. O total será recalculado automaticamente.</DialogDescription></DialogHeader><form onSubmit={submit} className="grid gap-4">
    <label className="field-label">Sabor ou produto<select className="field-control px-3" value={flavor} onChange={(event) => selectFlavor(event.target.value as SaleFlavor)}>{isLegacy && <option value={flavor}>{flavor} (registro antigo)</option>}{flavors.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
    {ml !== 0 && <label className="field-label">Tamanho<select className="field-control px-3" value={ml} disabled={isLegacy} onChange={(event) => selectSize(Number(event.target.value))}>{isLegacy ? <option value={ml}>{ml.toLocaleString("pt-BR")} ml (registro antigo)</option> : currentProducts.map((item) => <option key={item.ml} value={item.ml}>{item.ml.toLocaleString("pt-BR")} ml</option>)}</select></label>}
    {isLegacy && <p className="text-sm text-muted-foreground">Para mudar o tamanho de um produto antigo, escolha primeiro um sabor do catálogo atual.</p>}
    <div className="grid grid-cols-2 gap-3"><label className="field-label">Quantidade<Input type="number" min="1" max="10000" step="1" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} className="field-control" required /></label><label className="field-label">Valor unitário (R$)<Input inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} className="field-control" required /></label></div>
    <label className="field-label">Forma de pagamento<select className="field-control px-3" value={payment} onChange={(event) => setPayment(event.target.value as PaymentMethod)}>{sale.paymentMethod === "Não informado" && <option value="Não informado">Não informado</option>}{["Pix", "Dinheiro", "Cartão", "Fiado"].map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
    {payment === "Fiado" && <label className="field-label">Pagar quando?<Input type="date" min={sale.date} value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="field-control" required /></label>}
    {orderSize > 1 && <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">Produto e quantidade: somente este item. Pagamento: os {orderSize} itens da mesma venda.</p>}
    <div className="rounded-xl bg-muted p-3 text-center"><span className="block text-sm text-muted-foreground">Novo total deste item</span><strong className="text-xl">{money.format(quantity * (Number(price.replace(",", ".")) || 0))}</strong></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancelar</Button><Button type="submit" className="add-button" disabled={busy}>{busy ? "Salvando..." : "Salvar alterações"}</Button></div>
  </form></DialogContent></Dialog>;
}

function SaleCard({ sale, onEdit, onDelete, showDate = false }: { sale: Sale; onEdit: () => void; onDelete: () => void; showDate?: boolean }) {
  return <article className="record-card"><div className="w-16 shrink-0 text-xs font-semibold text-stone-500">{showDate && <span className="block text-amber-900">{formatDate(sale.date)}</span>}{saleTime(sale.createdAt)}</div><div className="min-w-0 flex-1"><strong className="block">{sale.flavor === "Combo degustação" ? "Combo degustação · 4 × 120 ml" : isJellyFlavor(sale.flavor) ? `${sale.flavor} · 1 pote` : `${sale.ml.toLocaleString("pt-BR")} ml ${displayFlavor(sale.flavor)}`}</strong><span className="text-xs text-stone-500">{sale.flavor === "Combo degustação" ? `Qtd.: ${sale.quantity} combo${sale.quantity > 1 ? "s" : ""} · ${sale.quantity * 4} pudins` : `Qtd.: ${sale.quantity}`} · {sale.paymentMethod}</span>{sale.paymentMethod === "Fiado" && sale.dueDate && <span className="block text-xs font-semibold text-orange-700">Pagar em {formatDate(sale.dueDate)}</span>}{sale.observation && <span className="mt-1 block text-xs italic text-stone-500">Obs.: {sale.observation}</span>}</div><strong className="shrink-0 text-amber-900">{money.format(sale.quantity * sale.unitPriceCents / 100)}</strong><div className="flex shrink-0 flex-col gap-1"><Button variant="outline" size="sm" className="gap-1" onClick={onEdit} aria-label={`Editar ${sale.flavor}`}><Pencil className="size-4" /><span className="hidden sm:inline">Editar</span></Button><DeleteButton description="A venda será removida para as duas pessoas." onDelete={onDelete} /></div></article>;
}

function OrderCard({ items, onEdit, onDelete, showDate = false }: { items: Sale[]; onEdit: (sale: Sale) => void; onDelete: () => void; showDate?: boolean }) {
  const first = items[0];
  const totalCents = items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
  return <article className="record-card flex-col !items-stretch"><div className="flex items-start justify-between gap-3"><div><strong>Venda com {items.length} modelos</strong><span className="block text-xs text-stone-500">{showDate ? `${formatDate(first.date)} · ` : ""}{saleTime(first.createdAt)} · {first.paymentMethod}</span></div><div className="flex items-center gap-2"><strong className="text-amber-900">{money.format(totalCents / 100)}</strong><DeleteButton description="A venda completa e todos os itens serão removidos para as duas pessoas." onDelete={onDelete} /></div></div><div className="mt-1 grid gap-1 border-t border-amber-200 pt-2">{items.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0 flex-1">{item.quantity} × {isJellyFlavor(item.flavor) ? item.flavor : `${item.ml.toLocaleString("pt-BR")} ml ${displayFlavor(item.flavor)}`}</span><span className="shrink-0">{money.format(item.quantity * item.unitPriceCents / 100)}</span><Button variant="outline" size="icon-sm" onClick={() => onEdit(item)} aria-label={`Editar ${item.flavor}`} title="Editar item"><Pencil className="size-4" /></Button></div>)}</div>{first.paymentMethod === "Fiado" && first.dueDate && <span className="text-xs font-semibold text-amber-900">Pagar em {formatDate(first.dueDate)}</span>}{first.observation && <span className="text-xs italic text-stone-500">Obs.: {first.observation}</span>}</article>;
}
function ExpenseCard({ expense, onDelete, showDate = false }: { expense: Expense; onDelete: () => void; showDate?: boolean }) { return <article className="record-card">{showDate && <div className="w-16 shrink-0 text-xs font-semibold text-amber-900">{formatDate(expense.date)}</div>}<div className="min-w-0 flex-1"><strong className="block">{expense.description}</strong>{expense.observation && <span className="mt-1 block text-xs italic text-stone-500">Obs.: {expense.observation}</span>}</div><strong className="shrink-0 text-red-700">{money.format(expense.amountCents / 100)}</strong><DeleteButton description="O gasto será removido e o lucro será recalculado." onDelete={onDelete} /></article>; }
function EmptyState({ icon, text }: { icon: string; text: string }) { return <div className="content-card border-dashed py-10 text-center"><div className="mb-2 text-4xl">{icon}</div><p className="font-bold text-stone-800">{text}</p></div>; }
function DeleteButton({ description, onDelete }: { description: string; onDelete: () => void }) { return <AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Excluir registro"><Trash2 /></Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Excluir este registro?</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={onDelete}>Excluir</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>; }
