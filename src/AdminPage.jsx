import { useEffect, useMemo, useState } from "react";
import {
    Plus,
    Search,
    LogOut,
    ExternalLink,
    RefreshCw,
    Package,
    CheckCircle2,
    Hourglass,
    AlertCircle,
    Tag,
    Edit3,
    Trash2,
    X,
    Upload,
    Image as ImageIcon,
    LayoutGrid,
    List,
    Store,
    Eye,
    EyeOff,
    Minus,
    Instagram,
    MessageCircle,
    Palette,
    Sparkles,
    Save,
    ArrowLeft,
} from "lucide-react";
import { supabase } from "./lib/supabase";

const emptyForm = {
    kd_brg: "",
    id_kategori: 1,
    nama_brg: "",
    harga: "",
    harga_promo: "",
    deskripsi: "",
    gambar_utama: "",
    status_stok: "ready",
    is_aktif: true,
};

const emptyVariant = {
    nama_warna: "",
    stok: 0,
    gambar: "",
};

const COLOR_HEX_MAP = {
    camel: "#c8a06e",
    black: "#1a1a1a",
    white: "#ffffff",
    cream: "#fff0e1",
    khaki: "#d4b6a0",
    "dark khaki": "#8b6f4e",
    mocca: "#b79771",
    brown: "#6d523c",
    "dark brown": "#3d2b1f",
    "brown white": "#ff8d41",
    "brown leather": "#8b6f4e",
    tan: "#c4956a",
    pink: "#ff78a3",
    green: "#4c5c47",
    gold: "#c8a06e",
    "gold mesh": "#d4a96a",
    "rose gold": "#e8c5b0",
    silver: "#c0c0c0",
    beige: "#f5e6d3",
    bronze: "#a67c52",
    ivory: "#f0d5c5",
    charcoal: "#2c2c2c",
    red: "#dc2626",
    navy: "#1e3a8a",
    grey: "#9ca3af",
    gray: "#9ca3af",
    purple: "#9333ea",
};

const guessColorHex = (namaWarna) => {
    const key = String(namaWarna ?? "").trim().toLowerCase();
    return COLOR_HEX_MAP[key] ?? "#d4a96a";
};

const formatRupiah = (n) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(n || 0));

const getDiscountPercent = (harga, promo) => {
    const h = Number(harga || 0);
    const p = Number(promo || 0);
    if (!p || p <= 0 || p >= h) return 0;
    return Math.round(((h - p) / h) * 100);
};

const getNextKdBrg = (products) => {
    let maxNum = 0;
    products.forEach((p) => {
        const match = String(p.kd_brg || "").match(/^JH(\d+)$/i);
        if (match) {
            const num = parseInt(match[1], 10);
            if (num > maxNum) maxNum = num;
        }
    });
    return `JH${String(maxNum + 1).padStart(3, "0")}`;
};

const normalizePhone = (raw) => {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) return `62${digits.slice(1)}`;
    return digits;
};

const STATUS_META = {
    ready: {
        label: "Ready",
        fullLabel: "Ready Stock",
        pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dotClass: "bg-emerald-500",
    },
    preorder: {
        label: "PO",
        fullLabel: "Pre-Order",
        pillClass: "bg-amber-50 text-amber-700 border-amber-200",
        dotClass: "bg-amber-500",
    },
    habis: {
        label: "Habis",
        fullLabel: "Stok Habis",
        pillClass: "bg-gray-100 text-gray-600 border-gray-300",
        dotClass: "bg-gray-400",
    },
};

export default function AdminPage() {
    const [session, setSession] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loginError, setLoginError] = useState("");
    const [loginLoading, setLoginLoading] = useState(false);

    const [tab, setTab] = useState("produk");
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [variants, setVariants] = useState([]);
    const [loadingData, setLoadingData] = useState(false);

    // Filter & tampilan (otomatis grid/kartu di layar HP)
    const [search, setSearch] = useState("");
    const [filterKategori, setFilterKategori] = useState("all");
    const [filterStatus, setFilterStatus] = useState("all");
    const [viewMode, setViewMode] = useState(() =>
        typeof window !== "undefined" && window.innerWidth < 768 ? "grid" : "table"
    );
    const [modalTab, setModalTab] = useState("detail"); // "detail" | "varian"

    const [store, setStore] = useState({
        id: 1,
        nama_toko: "",
        tagline: "",
        teks_banner: "",
        no_wa_admin: "",
        instagram_url: "",
    });

    // Modal produk
    const [showModal, setShowModal] = useState(false);
    const [isEdit, setIsEdit] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [newVariant, setNewVariant] = useState(emptyVariant);
    const [uploading, setUploading] = useState(false);
    const [uploadingVariantId, setUploadingVariantId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [isDragging, setIsDragging] = useState(false);

    // Konfirmasi hapus custom
    const [confirmDialog, setConfirmDialog] = useState(null);

    // Toast notification
    const [toast, setToast] = useState(null);
    const notify = (msg, type = "success") => {
        setToast({ msg, type });
        setTimeout(() => {
            setToast((curr) => (curr?.msg === msg ? null : curr));
        }, 3200);
    };

    useEffect(() => {
        if (!supabase) {
            setAuthLoading(false);
            return;
        }
        supabase.auth.getSession().then(({ data }) => {
            setSession(data.session);
            setAuthLoading(false);
        });
        const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
            setSession(s);
        });
        return () => listener.subscription.unsubscribe();
    }, []);

    const loadData = async () => {
        if (!supabase) return;
        setLoadingData(true);
        const [katRes, brgRes, varRes, tokoRes] = await Promise.all([
            supabase.from("kategori").select("*").order("id_kategori", { ascending: true }),
            supabase.from("barang").select("*").order("kd_brg", { ascending: true }),
            supabase.from("varian_barang").select("*").order("id_varian", { ascending: true }),
            supabase.from("pengaturan_toko").select("*").eq("id", 1).maybeSingle(),
        ]);
        if (katRes.data) setCategories(katRes.data);
        if (brgRes.data) setProducts(brgRes.data);
        if (varRes.data) setVariants(varRes.data);
        if (tokoRes.data) setStore(tokoRes.data);
        setLoadingData(false);
    };

    useEffect(() => {
        if (session) loadData();
    }, [session]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoginError("");
        setLoginLoading(true);
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        setLoginLoading(false);
        if (error) setLoginError(error.message);
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
    };

    const openAdd = () => {
        setIsEdit(false);
        setModalTab("detail");
        setForm({
            ...emptyForm,
            kd_brg: getNextKdBrg(products),
            id_kategori: categories[0]?.id_kategori ?? 1,
        });
        setNewVariant(emptyVariant);
        setShowModal(true);
    };

    const openEdit = (item, initialTab = "detail") => {
        setIsEdit(true);
        setModalTab(initialTab);
        setForm({
            kd_brg: item.kd_brg,
            id_kategori: item.id_kategori ?? categories[0]?.id_kategori ?? 1,
            nama_brg: item.nama_brg ?? "",
            harga: item.harga ?? "",
            harga_promo: item.harga_promo ?? "",
            deskripsi: item.deskripsi ?? "",
            gambar_utama: item.gambar_utama ?? "",
            status_stok: item.status_stok ?? "ready",
            is_aktif: item.is_aktif !== false,
        });
        setNewVariant(emptyVariant);
        setShowModal(true);
    };

    const uploadToBucket = async (file, prefix) => {
        if (!file.type.startsWith("image/")) {
            notify("File harus berupa gambar (JPG, PNG, WebP).", "error");
            return null;
        }
        const ext = file.name.split(".").pop();
        const fileName = `${prefix}-${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
            .from("produk")
            .upload(fileName, file, { upsert: true });

        if (uploadError) {
            notify("Gagal upload: " + uploadError.message, "error");
            return null;
        }

        const { data } = supabase.storage.from("produk").getPublicUrl(fileName);
        notify("Foto berhasil diupload!", "success");
        return data.publicUrl;
    };

    const handleUploadImage = async (file) => {
        if (!file) return;
        setUploading(true);
        const url = await uploadToBucket(file, form.kd_brg || "produk");
        setUploading(false);
        if (url) setForm((prev) => ({ ...prev, gambar_utama: url }));
    };

    const handleDropImage = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleUploadImage(file);
    };

    const handleSaveProduct = async (e) => {
        e.preventDefault();
        if (!form.kd_brg.trim() || !form.nama_brg.trim()) {
            notify("Kode barang dan nama produk wajib diisi.", "error");
            return;
        }
        setSaving(true);
        const payload = {
            kd_brg: form.kd_brg.trim().toUpperCase(),
            id_kategori: Number(form.id_kategori),
            nama_brg: form.nama_brg.trim(),
            harga: Number(form.harga),
            harga_promo: form.harga_promo ? Number(form.harga_promo) : null,
            deskripsi: form.deskripsi.trim(),
            gambar_utama: form.gambar_utama.trim() || null,
            status_stok: form.status_stok,
            is_aktif: form.is_aktif !== false,
        };

        const { error } = isEdit
            ? await supabase.from("barang").update(payload).eq("kd_brg", form.kd_brg)
            : await supabase.from("barang").insert(payload);

        setSaving(false);
        if (error) {
            notify("Gagal simpan: " + error.message, "error");
            return;
        }

        await loadData();
        if (!isEdit) {
            // Langsung masuk ke mode edit & tab varian agar mudah di HP
            setIsEdit(true);
            setModalTab("varian");
            setForm((prev) => ({ ...prev, kd_brg: payload.kd_brg }));
            notify("Produk ditambahkan! Silakan lanjut tambah varian warna.", "success");
        } else {
            setShowModal(false);
            notify("Produk berhasil diperbarui!", "success");
        }
    };

    const handleQuickStatusChange = async (kd_brg, status_stok) => {
        // Optimistic update
        setProducts((prev) =>
            prev.map((p) => (p.kd_brg === kd_brg ? { ...p, status_stok } : p))
        );
        const { error } = await supabase
            .from("barang")
            .update({ status_stok })
            .eq("kd_brg", kd_brg);
        if (error) {
            notify("Gagal ubah status: " + error.message, "error");
            loadData();
            return;
        }
        notify(`Status ${kd_brg} diubah ke ${STATUS_META[status_stok]?.fullLabel ?? status_stok}.`);
    };

    const handleAddVariant = async () => {
        if (!newVariant.nama_warna.trim()) {
            notify("Nama warna wajib diisi.", "error");
            return;
        }
        const { error } = await supabase.from("varian_barang").insert({
            kd_brg: form.kd_brg,
            nama_warna: newVariant.nama_warna.trim(),
            stok: Number(newVariant.stok || 0),
            gambar: newVariant.gambar.trim() || null,
        });
        if (error) {
            notify("Gagal tambah warna: " + error.message, "error");
            return;
        }
        setNewVariant(emptyVariant);
        notify("Varian warna ditambahkan!");
        loadData();
    };

    const handleUpdateVariant = async (id_varian, updates) => {
        setVariants((prev) =>
            prev.map((v) => (v.id_varian === id_varian ? { ...v, ...updates } : v))
        );
        const { error } = await supabase
            .from("varian_barang")
            .update(updates)
            .eq("id_varian", id_varian);
        if (error) {
            notify("Gagal update warna: " + error.message, "error");
            loadData();
            return;
        }
        notify("Varian diperbarui!");
    };

    const handleUploadVariantImage = async (e, id_varian) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingVariantId(id_varian);
        const url = await uploadToBucket(file, `${form.kd_brg}-v${id_varian}`);
        setUploadingVariantId(null);
        if (url) handleUpdateVariant(id_varian, { gambar: url });
    };

    const confirmDeleteVariant = (id_varian, nama_warna) => {
        setConfirmDialog({
            title: "Hapus Varian Warna?",
            message: `Varian warna "${nama_warna}" akan dihapus permanen dari produk ${form.kd_brg}.`,
            onConfirm: async () => {
                setConfirmDialog(null);
                const { error } = await supabase
                    .from("varian_barang")
                    .delete()
                    .eq("id_varian", id_varian);
                if (error) {
                    notify("Gagal hapus warna: " + error.message, "error");
                    return;
                }
                notify(`Varian "${nama_warna}" dihapus.`);
                loadData();
            },
        });
    };

    const confirmDeleteProduct = (item) => {
        setConfirmDialog({
            title: `Hapus ${item.nama_brg}?`,
            message: `Produk berkode ${item.kd_brg} beserta data terkaitnya akan dihapus permanen dari katalog.`,
            onConfirm: async () => {
                setConfirmDialog(null);
                const { error } = await supabase
                    .from("barang")
                    .delete()
                    .eq("kd_brg", item.kd_brg);
                if (error) {
                    notify("Gagal hapus: " + error.message, "error");
                    return;
                }
                notify(`Produk ${item.kd_brg} dihapus.`);
                loadData();
            },
        });
    };

    const handleSaveStore = async (e) => {
        e.preventDefault();
        setSaving(true);
        const { error } = await supabase
            .from("pengaturan_toko")
            .update({
                nama_toko: store.nama_toko,
                tagline: store.tagline,
                teks_banner: store.teks_banner,
                no_wa_admin: store.no_wa_admin,
                instagram_url: store.instagram_url,
            })
            .eq("id", 1);
        setSaving(false);
        if (error) {
            notify("Gagal simpan pengaturan: " + error.message, "error");
            return;
        }
        notify("Pengaturan toko berhasil disimpan!");
    };

    // Statistik & filtering
    const stats = useMemo(() => {
        const ready = products.filter((p) => p.status_stok === "ready").length;
        const preorder = products.filter((p) => p.status_stok === "preorder").length;
        const habis = products.filter((p) => p.status_stok === "habis").length;
        const promo = products.filter(
            (p) => p.harga_promo && Number(p.harga_promo) > 0 && Number(p.harga_promo) < Number(p.harga)
        ).length;
        return { total: products.length, ready, preorder, habis, promo };
    }, [products]);

    const catMap = useMemo(
        () => Object.fromEntries(categories.map((c) => [c.id_kategori, c.nama_kategori])),
        [categories]
    );

    const variantsByProduct = useMemo(() => {
        const map = {};
        variants.forEach((v) => {
            if (!map[v.kd_brg]) map[v.kd_brg] = [];
            map[v.kd_brg].push(v);
        });
        return map;
    }, [variants]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return products.filter((p) => {
            const matchSearch =
                !q ||
                p.nama_brg?.toLowerCase().includes(q) ||
                p.kd_brg?.toLowerCase().includes(q);
            const matchCat =
                filterKategori === "all" || String(p.id_kategori) === String(filterKategori);
            const matchStatus =
                filterStatus === "all"
                    ? true
                    : filterStatus === "promo"
                        ? Boolean(p.harga_promo && Number(p.harga_promo) > 0 && Number(p.harga_promo) < Number(p.harga))
                        : p.status_stok === filterStatus;
            return matchSearch && matchCat && matchStatus;
        });
    }, [products, search, filterKategori, filterStatus]);

    const currentVariants = variantsByProduct[form.kd_brg] || [];
    const formDiscount = getDiscountPercent(form.harga, form.harga_promo);

    // ─── STATE LOADING / BELUM KONFIGURASI ────────────────────────────────────
    if (!supabase) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-rose-50 p-4">
                <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-pink-100 p-6 text-center space-y-3">
                    <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
                    <h1 className="text-lg font-bold text-gray-800">Supabase Belum Terkonfigurasi</h1>
                    <p className="text-sm text-gray-500">
                        Pastikan <code className="bg-pink-50 px-1.5 py-0.5 rounded text-pink-600">VITE_SUPABASE_URL</code> dan{" "}
                        <code className="bg-pink-50 px-1.5 py-0.5 rounded text-pink-600">VITE_SUPABASE_ANON_KEY</code> sudah diisi di file <code className="bg-gray-100 px-1.5 py-0.5 rounded">.env</code>.
                    </p>
                </div>
            </div>
        );
    }

    if (authLoading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-rose-50 via-pink-50 to-fuchsia-50 text-pink-600 gap-3">
                <RefreshCw className="w-7 h-7 animate-spin" />
                <span className="text-sm font-semibold">Memuat Dashboard Admin...</span>
            </div>
        );
    }

    // ─── HALAMAN LOGIN ────────────────────────────────────────────────────────
    if (!session) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-rose-50 via-pink-50 to-fuchsia-50 p-4">
                <form
                    onSubmit={handleLogin}
                    className="w-full max-w-sm bg-white rounded-3xl shadow-xl p-7 space-y-5 border border-pink-100"
                >
                    <div className="text-center space-y-2">
                        <img
                            src="/logo.png"
                            alt="Mamiku JimsHoney"
                            className="w-16 h-16 mx-auto rounded-full object-contain shadow-sm border border-pink-100 bg-white"
                        />
                        <div>
                            <h1 className="text-xl font-extrabold text-gray-800">
                                Admin Mamiku <span className="text-pink-600">JimsHoney</span>
                            </h1>
                            <p className="text-xs text-gray-500 mt-1">
                                Masuk untuk mengelola produk, stok, & pengaturan toko
                            </p>
                        </div>
                    </div>

                    {loginError && (
                        <div className="flex items-start gap-2 text-xs bg-rose-50 text-rose-600 p-3 rounded-xl border border-rose-200">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{loginError}</span>
                        </div>
                    )}

                    <div className="space-y-3">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">
                                Email Admin
                            </label>
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full border border-pink-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 focus:border-transparent"
                                placeholder="admin@email.com"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">
                                Password
                            </label>
                            <div className="relative">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full border border-pink-200 rounded-xl pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 focus:border-transparent"
                                    placeholder="••••••••"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((v) => !v)}
                                    aria-label="Lihat password"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-pink-600"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loginLoading}
                        className="w-full flex items-center justify-center gap-2 bg-pink-600 hover:bg-pink-700 disabled:opacity-60 text-white text-sm font-bold py-3 rounded-xl shadow-md hover:shadow-lg transition-all"
                    >
                        {loginLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
                        <span>{loginLoading ? "Memproses..." : "Masuk ke Dashboard"}</span>
                    </button>

                    <a
                        href="/"
                        className="flex items-center justify-center gap-1.5 text-xs font-medium text-gray-500 hover:text-pink-600 transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Kembali ke Katalog Toko
                    </a>
                </form>
            </div>
        );
    }

    // ─── DASHBOARD UTAMA ──────────────────────────────────────────────────────
    return (
        <div className="min-h-screen bg-rose-50/50 text-gray-800 pb-24 md:pb-12">
            {/* Toast Notification */}
            {toast && (
                <div
                    role="status"
                    className={`fixed bottom-20 md:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[70] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl text-sm font-medium border animate-fade-in ${toast.type === "error"
                        ? "bg-rose-600 text-white border-rose-500"
                        : "bg-gray-900 text-white border-gray-800"
                        }`}
                >
                    {toast.type === "error" ? (
                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-200" />
                    ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    )}
                    <span className="flex-1">{toast.msg}</span>
                    <button
                        onClick={() => setToast(null)}
                        className="ml-1 opacity-70 hover:opacity-100 p-1"
                        aria-label="Tutup notifikasi"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* Header Sticky */}
            <header className="bg-white/90 backdrop-blur border-b border-pink-100 sticky top-0 z-30 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <img
                            src="/logo.png"
                            alt="Logo"
                            className="w-9 h-9 rounded-full object-contain border border-pink-100 bg-white shadow-sm shrink-0"
                        />
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h1 className="font-extrabold text-sm sm:text-base text-gray-800 truncate">
                                    Admin <span className="text-pink-600">Mamiku JimsHoney</span>
                                </h1>
                                <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    Live
                                </span>
                            </div>
                            <p className="text-[11px] text-gray-500 truncate">{session.user.email}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <button
                            onClick={loadData}
                            disabled={loadingData}
                            title="Muat ulang data"
                            className="p-2 rounded-xl border border-pink-100 bg-white text-gray-600 hover:bg-pink-50 hover:text-pink-600 transition"
                        >
                            <RefreshCw className={`w-4 h-4 ${loadingData ? "animate-spin text-pink-600" : ""}`} />
                        </button>
                        <a
                            href="/"
                            className="flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 py-2 rounded-xl border border-pink-100 bg-white text-gray-700 hover:bg-pink-50 hover:text-pink-600 transition"
                        >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Lihat Katalog</span>
                        </a>
                        <button
                            onClick={handleLogout}
                            className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/70 transition"
                        >
                            <LogOut className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Logout</span>
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-5">
                {/* Navigation Tabs + Tombol Tambah (desktop) */}
                <div className="hidden md:flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex bg-white p-1 rounded-2xl border border-pink-100 shadow-sm">
                        <button
                            onClick={() => setTab("produk")}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === "produk"
                                ? "bg-pink-600 text-white shadow-sm"
                                : "text-gray-600 hover:text-pink-600 hover:bg-pink-50"
                                }`}
                        >
                            <Package className="w-4 h-4" />
                            <span>Produk</span>
                            <span
                                className={`text-[11px] px-1.5 py-0.5 rounded-full font-bold ${tab === "produk" ? "bg-white/20 text-white" : "bg-pink-50 text-pink-600"
                                    }`}
                            >
                                {products.length}
                            </span>
                        </button>
                        <button
                            onClick={() => setTab("toko")}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === "toko"
                                ? "bg-pink-600 text-white shadow-sm"
                                : "text-gray-600 hover:text-pink-600 hover:bg-pink-50"
                                }`}
                        >
                            <Store className="w-4 h-4" />
                            <span>Pengaturan Toko</span>
                        </button>
                    </div>

                    {tab === "produk" && (
                        <button
                            onClick={openAdd}
                            className="flex items-center gap-2 bg-pink-600 hover:bg-pink-700 active:scale-[0.98] text-white text-sm font-bold px-4 py-2.5 rounded-xl shadow-md hover:shadow-lg transition-all"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Produk</span>
                        </button>
                    )}
                </div>

                {/* ── TAB PRODUK ───────────────────────────────────────────── */}
                {tab === "produk" && (
                    <div className="space-y-4 sm:space-y-5">
                        {/* Kartu Statistik Interaktif (horizontal scroll di HP, grid 5 di desktop) */}
                        <div className="flex overflow-x-auto gap-2.5 pb-1 -mx-3 px-3 sm:mx-0 sm:px-0 md:grid md:grid-cols-5 md:gap-3 scrollbar-hide">
                            {[
                                {
                                    key: "all",
                                    label: "Semua",
                                    value: stats.total,
                                    icon: Package,
                                    iconBg: "bg-pink-100 text-pink-600",
                                    ring: "ring-pink-400 border-pink-300",
                                },
                                {
                                    key: "ready",
                                    label: "Ready",
                                    value: stats.ready,
                                    icon: CheckCircle2,
                                    iconBg: "bg-emerald-100 text-emerald-600",
                                    ring: "ring-emerald-400 border-emerald-300",
                                },
                                {
                                    key: "preorder",
                                    label: "Pre-Order",
                                    value: stats.preorder,
                                    icon: Hourglass,
                                    iconBg: "bg-amber-100 text-amber-600",
                                    ring: "ring-amber-400 border-amber-300",
                                },
                                {
                                    key: "habis",
                                    label: "Habis",
                                    value: stats.habis,
                                    icon: AlertCircle,
                                    iconBg: "bg-gray-100 text-gray-600",
                                    ring: "ring-gray-400 border-gray-300",
                                },
                                {
                                    key: "promo",
                                    label: "Promo",
                                    value: stats.promo,
                                    icon: Tag,
                                    iconBg: "bg-rose-100 text-rose-600",
                                    ring: "ring-rose-400 border-rose-300",
                                },
                            ].map((card) => {
                                const Icon = card.icon;
                                const active = filterStatus === card.key;
                                return (
                                    <button
                                        key={card.key}
                                        type="button"
                                        onClick={() => setFilterStatus(card.key)}
                                        className={`shrink-0 min-w-[120px] md:min-w-0 text-left bg-white rounded-2xl p-3 md:p-4 border shadow-sm transition-all active:scale-[0.98] hover:shadow-md flex items-center gap-2.5 md:gap-3 ${active ? `ring-2 ${card.ring}` : "border-pink-100"
                                            }`}
                                    >
                                        <div className={`w-9 h-9 md:w-10 md:h-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
                                            <Icon className="w-4 h-4 md:w-5 md:h-5" />
                                        </div>
                                        <div>
                                            <p className="text-[11px] font-medium text-gray-500 whitespace-nowrap">{card.label}</p>
                                            <p className="text-lg md:text-xl font-extrabold text-gray-800 leading-tight">{card.value}</p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Container Toolbar + Data */}
                        <div className="bg-white rounded-2xl border border-pink-100 shadow-sm overflow-hidden">
                            {/* Toolbar Filter & Pencarian */}
                            <div className="p-4 border-b border-pink-50 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
                                <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
                                    <div className="relative flex-1 max-w-sm">
                                        <Search className="w-4 h-4 text-pink-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="text"
                                            placeholder="Cari kode atau nama produk..."
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            className="w-full pl-9 pr-8 py-2 text-sm border border-pink-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-pink-400"
                                        />
                                        {search && (
                                            <button
                                                onClick={() => setSearch("")}
                                                aria-label="Hapus pencarian"
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>

                                    <select
                                        value={filterKategori}
                                        onChange={(e) => setFilterKategori(e.target.value)}
                                        className="border border-pink-200 rounded-xl px-3 py-2 text-sm bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-pink-400"
                                    >
                                        <option value="all">Semua Kategori</option>
                                        {categories.map((c) => (
                                            <option key={c.id_kategori} value={c.id_kategori}>
                                                {c.nama_kategori}
                                            </option>
                                        ))}
                                    </select>

                                    {(search || filterKategori !== "all" || filterStatus !== "all") && (
                                        <button
                                            onClick={() => {
                                                setSearch("");
                                                setFilterKategori("all");
                                                setFilterStatus("all");
                                            }}
                                            className="text-xs font-semibold text-pink-600 hover:text-pink-700 px-3 py-2 rounded-xl hover:bg-pink-50 transition whitespace-nowrap"
                                        >
                                            Reset Filter
                                        </button>
                                    )}
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-3">
                                    <span className="text-xs text-gray-500">
                                        Menampilkan <strong className="text-gray-700">{filtered.length}</strong> produk
                                    </span>
                                    <div className="inline-flex bg-rose-50 p-1 rounded-xl border border-pink-100">
                                        <button
                                            type="button"
                                            onClick={() => setViewMode("table")}
                                            title="Tampilan Tabel"
                                            className={`p-1.5 rounded-lg transition ${viewMode === "table"
                                                ? "bg-white text-pink-600 shadow-sm"
                                                : "text-gray-500 hover:text-pink-600"
                                                }`}
                                        >
                                            <List className="w-4 h-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setViewMode("grid")}
                                            title="Tampilan Kartu"
                                            className={`p-1.5 rounded-lg transition ${viewMode === "grid"
                                                ? "bg-white text-pink-600 shadow-sm"
                                                : "text-gray-500 hover:text-pink-600"
                                                }`}
                                        >
                                            <LayoutGrid className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Empty State */}
                            {filtered.length === 0 ? (
                                <div className="py-16 px-4 text-center space-y-2">
                                    <Package className="w-10 h-10 text-pink-200 mx-auto" />
                                    <p className="text-sm font-semibold text-gray-700">Tidak ada produk yang cocok</p>
                                    <p className="text-xs text-gray-400">
                                        Coba ubah kata kunci pencarian atau reset filter di atas.
                                    </p>
                                </div>
                            ) : viewMode === "table" ? (
                                /* ── TABLE VIEW ── */
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm text-left">
                                        <thead className="bg-rose-50/60 text-gray-600 text-[11px] uppercase tracking-wider">
                                            <tr>
                                                <th className="px-4 py-3 font-semibold">Produk</th>
                                                <th className="px-4 py-3 font-semibold">Kategori</th>
                                                <th className="px-4 py-3 font-semibold">Varian Warna</th>
                                                <th className="px-4 py-3 font-semibold">Harga</th>
                                                <th className="px-4 py-3 font-semibold">Status Stok</th>
                                                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-pink-50">
                                            {filtered.map((item) => {
                                                const itemVariants = variantsByProduct[item.kd_brg] || [];
                                                const totalStok = itemVariants.reduce(
                                                    (sum, v) => sum + Number(v.stok || 0),
                                                    0
                                                );
                                                const discount = getDiscountPercent(item.harga, item.harga_promo);
                                                const statusInfo = STATUS_META[item.status_stok] ?? STATUS_META.ready;

                                                return (
                                                    <tr key={item.kd_brg} className="hover:bg-rose-50/40 transition-colors">
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-3">
                                                                {item.gambar_utama ? (
                                                                    <img
                                                                        src={item.gambar_utama}
                                                                        alt={item.nama_brg}
                                                                        className="w-12 h-12 object-cover rounded-xl border border-pink-100 shrink-0"
                                                                    />
                                                                ) : (
                                                                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-rose-100 to-pink-50 border border-pink-100 flex items-center justify-center text-pink-400 shrink-0">
                                                                        <ImageIcon className="w-5 h-5" />
                                                                    </div>
                                                                )}
                                                                <div className="min-w-0">
                                                                    <div className="font-semibold text-gray-800 truncate">
                                                                        {item.nama_brg}
                                                                    </div>
                                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                                        <span className="font-mono text-[11px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                                                                            {item.kd_brg}
                                                                        </span>
                                                                        {item.is_aktif === false && (
                                                                            <span className="text-[10px] font-semibold bg-rose-50 text-rose-600 px-1.5 py-0.5 rounded">
                                                                                Nonaktif
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <span className="text-xs font-medium text-gray-600 bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-lg">
                                                                {catMap[item.id_kategori] || "-"}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-1.5">
                                                                <div className="flex -space-x-1">
                                                                    {itemVariants.slice(0, 5).map((v) => (
                                                                        <span
                                                                            key={v.id_varian}
                                                                            title={`${v.nama_warna} (stok: ${v.stok ?? 0})`}
                                                                            className="w-4 h-4 rounded-full border-2 border-white shadow-sm"
                                                                            style={{ backgroundColor: guessColorHex(v.nama_warna) }}
                                                                        />
                                                                    ))}
                                                                </div>
                                                                <span className="text-xs text-gray-500 whitespace-nowrap">
                                                                    {itemVariants.length} warna
                                                                    {itemVariants.length > 0 && ` · ${totalStok} pcs`}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="font-bold text-pink-600">
                                                                    {formatRupiah(item.harga_promo || item.harga)}
                                                                </span>
                                                                {discount > 0 && (
                                                                    <span className="text-[10px] font-bold bg-rose-500 text-white px-1.5 py-0.5 rounded-full">
                                                                        -{discount}%
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {discount > 0 && (
                                                                <div className="text-[11px] text-gray-400 line-through">
                                                                    {formatRupiah(item.harga)}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <select
                                                                value={item.status_stok}
                                                                onChange={(e) =>
                                                                    handleQuickStatusChange(item.kd_brg, e.target.value)
                                                                }
                                                                aria-label={`Ubah status ${item.nama_brg}`}
                                                                className={`text-xs font-semibold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none focus:ring-2 focus:ring-pink-300 ${statusInfo.pillClass}`}
                                                            >
                                                                <option value="ready">Ready Stock</option>
                                                                <option value="preorder">Pre-Order</option>
                                                                <option value="habis">Habis</option>
                                                            </select>
                                                        </td>
                                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    onClick={() => openEdit(item)}
                                                                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-pink-200 text-pink-600 bg-white hover:bg-pink-50 transition"
                                                                >
                                                                    <Edit3 className="w-3.5 h-3.5" />
                                                                    Edit
                                                                </button>
                                                                <button
                                                                    onClick={() => confirmDeleteProduct(item)}
                                                                    aria-label={`Hapus ${item.nama_brg}`}
                                                                    className="inline-flex items-center p-1.5 rounded-lg border border-rose-200 text-rose-600 bg-white hover:bg-rose-50 transition"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                /* ── GRID CARD VIEW ── */
                                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                    {filtered.map((item) => {
                                        const itemVariants = variantsByProduct[item.kd_brg] || [];
                                        const totalStok = itemVariants.reduce(
                                            (sum, v) => sum + Number(v.stok || 0),
                                            0
                                        );
                                        const discount = getDiscountPercent(item.harga, item.harga_promo);
                                        const statusInfo = STATUS_META[item.status_stok] ?? STATUS_META.ready;

                                        return (
                                            <div
                                                key={item.kd_brg}
                                                className="bg-white rounded-2xl border border-pink-100 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
                                            >
                                                <div className="relative aspect-[4/3] bg-gradient-to-br from-rose-100 to-pink-50 flex items-center justify-center overflow-hidden">
                                                    {item.gambar_utama ? (
                                                        <img
                                                            src={item.gambar_utama}
                                                            alt={item.nama_brg}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <ImageIcon className="w-10 h-10 text-pink-300" />
                                                    )}
                                                    <span className="absolute top-2 left-2 font-mono text-[10px] font-bold bg-white/90 text-gray-700 px-2 py-0.5 rounded-full shadow-sm">
                                                        {item.kd_brg}
                                                    </span>
                                                    {discount > 0 && (
                                                        <span className="absolute top-2 right-2 text-[10px] font-bold bg-rose-500 text-white px-2 py-0.5 rounded-full shadow-sm">
                                                            -{discount}%
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="p-3.5 flex-1 flex flex-col gap-2">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div>
                                                            <p className="text-[10px] font-semibold text-pink-500 uppercase tracking-wider">
                                                                {catMap[item.id_kategori] || "-"}
                                                            </p>
                                                            <h3 className="font-bold text-sm text-gray-800 line-clamp-1">
                                                                {item.nama_brg}
                                                            </h3>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-baseline gap-1.5">
                                                        <span className="font-extrabold text-pink-600 text-sm">
                                                            {formatRupiah(item.harga_promo || item.harga)}
                                                        </span>
                                                        {discount > 0 && (
                                                            <span className="text-[11px] text-gray-400 line-through">
                                                                {formatRupiah(item.harga)}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
                                                        <div className="flex items-center gap-1.5">
                                                            <div className="flex -space-x-1">
                                                                {itemVariants.slice(0, 4).map((v) => (
                                                                    <span
                                                                        key={v.id_varian}
                                                                        className="w-3.5 h-3.5 rounded-full border border-white shadow-sm"
                                                                        style={{ backgroundColor: guessColorHex(v.nama_warna) }}
                                                                    />
                                                                ))}
                                                            </div>
                                                            <span>{itemVariants.length} warna ({totalStok})</span>
                                                        </div>
                                                    </div>

                                                    <div className="mt-auto pt-2.5 border-t border-pink-50 space-y-2">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <select
                                                                value={item.status_stok}
                                                                onChange={(e) =>
                                                                    handleQuickStatusChange(item.kd_brg, e.target.value)
                                                                }
                                                                className={`flex-1 text-xs font-semibold px-2.5 py-2 rounded-xl border cursor-pointer focus:outline-none min-h-[40px] ${statusInfo.pillClass}`}
                                                            >
                                                                <option value="ready">Ready Stock</option>
                                                                <option value="preorder">Pre-Order</option>
                                                                <option value="habis">Habis</option>
                                                            </select>
                                                            <button
                                                                onClick={() => confirmDeleteProduct(item)}
                                                                className="p-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 active:scale-95 transition min-h-[40px] min-w-[40px] flex items-center justify-center"
                                                                title="Hapus Produk"
                                                                aria-label={`Hapus ${item.nama_brg}`}
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <button
                                                                onClick={() => openEdit(item, "detail")}
                                                                className="flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-3 rounded-xl bg-pink-600 hover:bg-pink-700 active:scale-[0.98] text-white shadow-sm transition min-h-[42px]"
                                                            >
                                                                <Edit3 className="w-3.5 h-3.5" />
                                                                Edit Produk
                                                            </button>
                                                            <button
                                                                onClick={() => openEdit(item, "varian")}
                                                                className="flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-3 rounded-xl border border-pink-200 bg-pink-50/70 hover:bg-pink-100 active:scale-[0.98] text-pink-700 transition min-h-[42px]"
                                                            >
                                                                <Palette className="w-3.5 h-3.5" />
                                                                Warna ({itemVariants.length})
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ── TAB PENGATURAN TOKO ──────────────────────────────────── */}
                {tab === "toko" && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        <form
                            onSubmit={handleSaveStore}
                            className="lg:col-span-7 bg-white rounded-2xl border border-pink-100 shadow-sm p-6 space-y-4"
                        >
                            <div className="flex items-center gap-2 border-b border-pink-50 pb-3">
                                <Store className="w-5 h-5 text-pink-600" />
                                <div>
                                    <h2 className="font-bold text-base text-gray-800">Informasi & Banner Toko</h2>
                                    <p className="text-xs text-gray-500">Perubahan langsung tampil di halaman katalog utama.</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Toko</label>
                                    <input
                                        type="text"
                                        value={store.nama_toko || ""}
                                        onChange={(e) => setStore({ ...store, nama_toko: e.target.value })}
                                        className="w-full border border-pink-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">Tagline (Badge Hero)</label>
                                    <input
                                        type="text"
                                        value={store.tagline || ""}
                                        onChange={(e) => setStore({ ...store, tagline: e.target.value })}
                                        className="w-full border border-pink-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Teks Banner Utama</label>
                                <textarea
                                    rows="3"
                                    value={store.teks_banner || ""}
                                    onChange={(e) => setStore({ ...store, teks_banner: e.target.value })}
                                    className="w-full border border-pink-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        No. WhatsApp Admin
                                    </label>
                                    <input
                                        type="text"
                                        value={store.no_wa_admin || ""}
                                        onChange={(e) => setStore({ ...store, no_wa_admin: e.target.value })}
                                        className="w-full border border-pink-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                                        placeholder="628xxxxxxxxxx"
                                    />
                                    <p className="text-[11px] text-gray-400 mt-1">Gunakan awalan 62 tanpa spasi/tanda +</p>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">URL Instagram</label>
                                    <input
                                        type="text"
                                        value={store.instagram_url || ""}
                                        onChange={(e) => setStore({ ...store, instagram_url: e.target.value })}
                                        className="w-full border border-pink-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                                        placeholder="https://instagram.com/..."
                                    />
                                </div>
                            </div>

                            <div className="pt-2">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center gap-2 bg-pink-600 hover:bg-pink-700 disabled:opacity-60 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-md transition"
                                >
                                    {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                    <span>{saving ? "Menyimpan..." : "Simpan Pengaturan"}</span>
                                </button>
                            </div>
                        </form>

                        {/* Live Preview Card */}
                        <div className="lg:col-span-5 space-y-4">
                            <div className="bg-gradient-to-br from-pink-50 via-rose-50 to-fuchsia-50 rounded-2xl border border-pink-200 p-6 text-center space-y-3 shadow-sm">
                                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold text-pink-600 bg-white/80 px-3 py-1 rounded-full shadow-sm">
                                    <Sparkles className="w-3 h-3" /> Live Preview Hero
                                </div>
                                <div>
                                    <span className="inline-block text-[11px] font-semibold text-pink-600 bg-pink-100 px-3 py-1 rounded-full mb-2">
                                        {store.tagline || "Tagline toko"}
                                    </span>
                                    <h3 className="text-2xl font-extrabold text-gray-800">
                                        {store.nama_toko || "Mamiku JimsHoney"}
                                    </h3>
                                </div>
                                <p className="text-xs text-gray-600 leading-relaxed">
                                    {store.teks_banner || "Teks banner promosi akan tampil di sini."}
                                </p>
                            </div>

                            <div className="bg-white rounded-2xl border border-pink-100 p-4 space-y-2.5 shadow-sm">
                                <p className="text-xs font-bold text-gray-700">Uji Tautan Cepat</p>
                                <div className="flex flex-wrap gap-2">
                                    <a
                                        href={`https://wa.me/${normalizePhone(store.no_wa_admin)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-2 rounded-xl hover:bg-emerald-100 transition"
                                    >
                                        <MessageCircle className="w-3.5 h-3.5" />
                                        Tes WhatsApp
                                    </a>
                                    {store.instagram_url && (
                                        <a
                                            href={store.instagram_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-pink-50 text-pink-700 border border-pink-200 px-3 py-2 rounded-xl hover:bg-pink-100 transition"
                                        >
                                            <Instagram className="w-3.5 h-3.5" />
                                            Buka Instagram
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </main>

            {/* ── BOTTOM NAV MOBILE (KHUSUS HP) ────────────────────────────── */}
            <nav
                aria-label="Navigasi Mobile Admin"
                className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white/95 backdrop-blur border-t border-pink-100 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
            >
                <div className="grid grid-cols-3 items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setTab("produk")}
                        className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition ${tab === "produk" ? "text-pink-600 bg-pink-50" : "text-gray-500"}`}
                    >
                        <Package className="w-5 h-5 mb-0.5" />
                        Produk
                    </button>

                    <button
                        type="button"
                        onClick={openAdd}
                        className="flex flex-col items-center justify-center -mt-4 bg-pink-600 hover:bg-pink-700 active:scale-95 text-white rounded-2xl py-2.5 shadow-lg shadow-pink-300/60 transition"
                    >
                        <Plus className="w-5 h-5" />
                        <span className="text-[10px] font-bold leading-none mt-0.5">Tambah</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setTab("toko")}
                        className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition ${tab === "toko" ? "text-pink-600 bg-pink-50" : "text-gray-500"}`}
                    >
                        <Store className="w-5 h-5 mb-0.5" />
                        Toko
                    </button>
                </div>
            </nav>

            {/* ── MODAL TAMBAH / EDIT PRODUK (BOTTOM SHEET DI HP) ─────────── */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
                    <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-2xl h-[92dvh] sm:h-auto sm:max-h-[92vh] flex flex-col shadow-2xl border border-pink-100 overflow-hidden">
                        {/* Sticky Modal Header */}
                        <div className="shrink-0 bg-white px-4 sm:px-6 pt-2.5 sm:pt-4 pb-3 border-b border-pink-100">
                            {/* Handle bar mobile */}
                            <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-2.5 sm:hidden" />
                            <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <h2 className="font-extrabold text-base sm:text-lg text-gray-800 truncate">
                                        {isEdit ? `Edit ${form.nama_brg || form.kd_brg}` : "Tambah Produk Baru"}
                                    </h2>
                                    <p className="text-[11px] sm:text-xs text-gray-500 truncate">
                                        {isEdit
                                            ? `Kode: ${form.kd_brg} · Kelola detail & varian warna`
                                            : "Setelah disimpan, lanjut tambah varian warna."}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="p-2.5 rounded-full text-gray-500 hover:text-pink-600 bg-gray-50 hover:bg-pink-50 transition shrink-0"
                                    aria-label="Tutup modal"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Tab switcher di dalam modal saat edit */}
                            {isEdit && (
                                <div className="grid grid-cols-2 gap-1.5 bg-rose-50 p-1 rounded-xl mt-3">
                                    <button
                                        type="button"
                                        onClick={() => setModalTab("detail")}
                                        className={`py-2 px-3 rounded-lg text-xs font-bold transition ${modalTab === "detail"
                                            ? "bg-white text-pink-600 shadow-sm"
                                            : "text-gray-500 hover:text-pink-600"
                                            }`}
                                    >
                                        Detail Produk
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setModalTab("varian")}
                                        className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${modalTab === "varian"
                                            ? "bg-white text-pink-600 shadow-sm"
                                            : "text-gray-500 hover:text-pink-600"
                                            }`}
                                    >
                                        <Palette className="w-3.5 h-3.5" />
                                        Varian Warna ({currentVariants.length})
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                            {(!isEdit || modalTab === "detail") && (
                            <form id="product-edit-form" onSubmit={handleSaveProduct} className="space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                                            Kode Barang
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            disabled={isEdit}
                                            value={form.kd_brg}
                                            onChange={(e) =>
                                                setForm({ ...form, kd_brg: e.target.value.toUpperCase() })
                                            }
                                            placeholder="JH018"
                                            className="w-full font-mono border border-pink-200 rounded-xl px-3.5 py-2 text-sm disabled:bg-gray-100 disabled:text-gray-500 focus:outline-none focus:ring-2 focus:ring-pink-400"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                                            Kategori
                                        </label>
                                        <select
                                            value={form.id_kategori}
                                            onChange={(e) => setForm({ ...form, id_kategori: e.target.value })}
                                            className="w-full border border-pink-200 rounded-xl px-3.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-pink-400"
                                        >
                                            {categories.map((c) => (
                                                <option key={c.id_kategori} value={c.id_kategori}>
                                                    {c.nama_kategori}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Nama Produk
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.nama_brg}
                                        onChange={(e) => setForm({ ...form, nama_brg: e.target.value })}
                                        placeholder="Contoh: Carla Bag"
                                        className="w-full border border-pink-200 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                                            Harga Normal (Rp)
                                        </label>
                                        <input
                                            type="number"
                                            required
                                            min="0"
                                            value={form.harga}
                                            onChange={(e) => setForm({ ...form, harga: e.target.value })}
                                            placeholder="164000"
                                            className="w-full border border-pink-200 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                                        />
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="text-xs font-semibold text-gray-700">
                                                Harga Promo (Opsional)
                                            </label>
                                            {formDiscount > 0 && (
                                                <span className="text-[10px] font-bold bg-rose-500 text-white px-2 py-0.5 rounded-full">
                                                    Diskon {formDiscount}%
                                                </span>
                                            )}
                                        </div>
                                        <input
                                            type="number"
                                            min="0"
                                            value={form.harga_promo}
                                            onChange={(e) => setForm({ ...form, harga_promo: e.target.value })}
                                            placeholder="Kosongkan jika tidak promo"
                                            className="w-full border border-pink-200 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                                        />
                                    </div>
                                </div>

                                {/* Segmented Status Stok */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                                        Status Stok
                                    </label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {[
                                            { value: "ready", label: "Ready Stock", activeClass: "bg-emerald-50 border-emerald-400 text-emerald-700 ring-1 ring-emerald-300" },
                                            { value: "preorder", label: "Pre-Order", activeClass: "bg-amber-50 border-amber-400 text-amber-700 ring-1 ring-amber-300" },
                                            { value: "habis", label: "Habis", activeClass: "bg-gray-100 border-gray-400 text-gray-700 ring-1 ring-gray-300" },
                                        ].map((opt) => (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => setForm({ ...form, status_stok: opt.value })}
                                                className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${form.status_stok === opt.value
                                                    ? opt.activeClass
                                                    : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                                                    }`}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Deskripsi Produk
                                    </label>
                                    <textarea
                                        rows="3"
                                        value={form.deskripsi}
                                        onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                                        placeholder="Jelaskan bahan, ukuran, dan keunggulan produk..."
                                        className="w-full border border-pink-200 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                                    />
                                </div>

                                {/* Upload Foto Drag & Drop */}
                                <div className="space-y-2">
                                    <label className="block text-xs font-semibold text-gray-700">
                                        Foto Utama Produk
                                    </label>
                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setIsDragging(true);
                                        }}
                                        onDragLeave={() => setIsDragging(false)}
                                        onDrop={handleDropImage}
                                        className={`border-2 border-dashed rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4 transition ${isDragging
                                            ? "border-pink-500 bg-pink-50"
                                            : "border-pink-200 bg-rose-50/40"
                                            }`}
                                    >
                                        {form.gambar_utama ? (
                                            <div className="relative shrink-0">
                                                <img
                                                    src={form.gambar_utama}
                                                    alt="Preview"
                                                    className="w-20 h-20 object-cover rounded-xl border border-pink-200 shadow-sm"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setForm({ ...form, gambar_utama: "" })}
                                                    title="Hapus foto"
                                                    className="absolute -top-2 -right-2 bg-rose-500 text-white rounded-full p-1 shadow hover:bg-rose-600"
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="w-20 h-20 rounded-xl bg-white border border-pink-100 flex items-center justify-center text-pink-300 shrink-0">
                                                <ImageIcon className="w-7 h-7" />
                                            </div>
                                        )}

                                        <div className="flex-1 w-full space-y-2 text-center sm:text-left">
                                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                                <label className="inline-flex items-center gap-1.5 bg-white hover:bg-pink-50 text-pink-600 border border-pink-200 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer shadow-sm transition">
                                                    <Upload className="w-3.5 h-3.5" />
                                                    <span>{uploading ? "Mengupload..." : "Pilih / Tarik Foto"}</span>
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        disabled={uploading}
                                                        onChange={(e) => handleUploadImage(e.target.files?.[0])}
                                                        className="hidden"
                                                    />
                                                </label>
                                                <span className="text-[11px] text-gray-400">JPG, PNG, atau WebP</span>
                                            </div>
                                            <input
                                                type="text"
                                                value={form.gambar_utama}
                                                onChange={(e) => setForm({ ...form, gambar_utama: e.target.value })}
                                                placeholder="Atau tempel URL gambar utama di sini..."
                                                className="w-full border border-pink-200 bg-white rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-pink-400"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Visibility toggle */}
                                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-rose-50/50 border border-pink-100 cursor-pointer select-none">
                                    <div>
                                        <p className="text-xs font-bold text-gray-700">Tampilkan di Katalog</p>
                                        <p className="text-[11px] text-gray-500">Jika dimatikan, produk disembunyikan dari pembeli.</p>
                                    </div>
                                    <input
                                        type="checkbox"
                                        checked={form.is_aktif !== false}
                                        onChange={(e) => setForm({ ...form, is_aktif: e.target.checked })}
                                        className="w-5 h-5 rounded border-pink-300 text-pink-600 focus:ring-pink-400"
                                    />
                                </label>
                            </form>
                            )}

                            {/* ── MANAJER VARIAN WARNA ── */}
                            {isEdit && modalTab === "varian" && (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h3 className="flex items-center gap-2 font-bold text-sm text-gray-800">
                                            <Palette className="w-4 h-4 text-pink-500" />
                                            Varian Warna ({currentVariants.length})
                                        </h3>
                                        <span className="text-xs text-gray-500">
                                            Total stok:{" "}
                                            <strong className="text-pink-600">
                                                {currentVariants.reduce((sum, v) => sum + Number(v.stok || 0), 0)} pcs
                                            </strong>
                                        </span>
                                    </div>

                                    <div className="space-y-2">
                                        {currentVariants.map((v) => (
                                            <div
                                                key={v.id_varian}
                                                className="flex flex-wrap items-center gap-3 bg-rose-50/40 p-3 rounded-2xl border border-pink-100"
                                            >
                                                {v.gambar ? (
                                                    <img
                                                        src={v.gambar}
                                                        alt={v.nama_warna}
                                                        className="w-11 h-11 object-cover rounded-xl border border-pink-200 shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-11 h-11 rounded-xl bg-white border border-pink-100 flex items-center justify-center shrink-0">
                                                        <span
                                                            className="w-6 h-6 rounded-full border border-gray-200 shadow-inner"
                                                            style={{ backgroundColor: guessColorHex(v.nama_warna) }}
                                                        />
                                                    </div>
                                                )}

                                                <div className="flex-1 min-w-[120px]">
                                                    <div className="flex items-center gap-1.5">
                                                        <span
                                                            className="w-2.5 h-2.5 rounded-full border border-gray-300"
                                                            style={{ backgroundColor: guessColorHex(v.nama_warna) }}
                                                        />
                                                        <span className="text-sm font-bold text-gray-800">{v.nama_warna}</span>
                                                    </div>
                                                    <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-pink-600 cursor-pointer hover:underline mt-0.5">
                                                        <Upload className="w-3 h-3" />
                                                        {uploadingVariantId === v.id_varian
                                                            ? "Mengupload..."
                                                            : v.gambar
                                                                ? "Ganti foto"
                                                                : "Upload foto"}
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            onChange={(e) => handleUploadVariantImage(e, v.id_varian)}
                                                            className="hidden"
                                                        />
                                                    </label>
                                                </div>

                                                {/* Stepper Stok Interaktif */}
                                                <div className="flex items-center gap-1 bg-white border border-pink-200 rounded-xl p-1">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleUpdateVariant(v.id_varian, {
                                                                stok: Math.max(0, Number(v.stok || 0) - 1),
                                                            })
                                                        }
                                                        aria-label="Kurangi stok"
                                                        className="p-1 rounded-lg hover:bg-pink-50 text-pink-600 transition"
                                                    >
                                                        <Minus className="w-3.5 h-3.5" />
                                                    </button>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        value={v.stok ?? 0}
                                                        onChange={(e) =>
                                                            setVariants((prev) =>
                                                                prev.map((item) =>
                                                                    item.id_varian === v.id_varian
                                                                        ? { ...item, stok: Number(e.target.value || 0) }
                                                                        : item
                                                                )
                                                            )
                                                        }
                                                        onBlur={(e) =>
                                                            handleUpdateVariant(v.id_varian, {
                                                                stok: Math.max(0, Number(e.target.value || 0)),
                                                            })
                                                        }
                                                        className="w-12 text-center text-xs font-bold text-gray-700 focus:outline-none"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleUpdateVariant(v.id_varian, {
                                                                stok: Number(v.stok || 0) + 1,
                                                            })
                                                        }
                                                        aria-label="Tambah stok"
                                                        className="p-1 rounded-lg hover:bg-pink-50 text-pink-600 transition"
                                                    >
                                                        <Plus className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => confirmDeleteVariant(v.id_varian, v.nama_warna)}
                                                    aria-label={`Hapus warna ${v.nama_warna}`}
                                                    className="p-2 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 transition"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ))}

                                        {currentVariants.length === 0 && (
                                            <div className="text-center py-5 rounded-2xl border border-dashed border-pink-200 text-xs text-gray-400">
                                                Belum ada varian warna untuk produk ini.
                                            </div>
                                        )}
                                    </div>

                                    {/* Form Tambah Warna */}
                                    <div className="bg-pink-50/70 p-3.5 rounded-2xl border border-pink-100 space-y-2.5">
                                        <p className="text-xs font-bold text-pink-700 flex items-center gap-1.5">
                                            <Plus className="w-3.5 h-3.5" /> Tambah Varian Warna Baru
                                        </p>
                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                            <input
                                                type="text"
                                                placeholder="Nama warna (mis. Black, Mocca)"
                                                value={newVariant.nama_warna}
                                                onChange={(e) =>
                                                    setNewVariant({ ...newVariant, nama_warna: e.target.value })
                                                }
                                                className="sm:col-span-6 border border-pink-200 rounded-xl px-3 py-2.5 text-sm sm:text-xs bg-white focus:outline-none focus:ring-2 focus:ring-pink-400"
                                            />
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="Stok"
                                                value={newVariant.stok}
                                                onChange={(e) =>
                                                    setNewVariant({ ...newVariant, stok: e.target.value })
                                                }
                                                className="sm:col-span-3 border border-pink-200 rounded-xl px-3 py-2.5 text-sm sm:text-xs bg-white focus:outline-none focus:ring-2 focus:ring-pink-400"
                                            />
                                            <button
                                                type="button"
                                                onClick={handleAddVariant}
                                                className="sm:col-span-3 bg-pink-600 hover:bg-pink-700 active:scale-[0.98] text-white text-sm sm:text-xs font-bold px-3 py-2.5 rounded-xl shadow-sm transition min-h-[42px]"
                                            >
                                                + Tambah
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Sticky Modal Footer */}
                        <div className="shrink-0 bg-white border-t border-pink-100 px-4 sm:px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="flex-1 sm:flex-none px-4 py-3 sm:py-2.5 text-sm font-semibold rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 transition min-h-[44px]"
                            >
                                Tutup
                            </button>
                            {(!isEdit || modalTab === "detail") && (
                                <button
                                    type="submit"
                                    form="product-edit-form"
                                    disabled={saving || uploading}
                                    className="flex-[2] sm:flex-none sm:ml-auto inline-flex items-center justify-center gap-1.5 px-5 py-3 sm:py-2.5 text-sm font-bold rounded-xl bg-pink-600 hover:bg-pink-700 active:scale-[0.98] text-white shadow-md disabled:opacity-60 transition min-h-[44px]"
                                >
                                    {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                    <span>{saving ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan & Lanjut"}</span>
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ── MODAL KONFIRMASI HAPUS ───────────────────────────────────── */}
            {confirmDialog && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-pink-100 space-y-4">
                        <div className="w-11 h-11 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                            <Trash2 className="w-5 h-5" />
                        </div>
                        <div className="text-center space-y-1">
                            <h3 className="font-bold text-gray-800">{confirmDialog.title}</h3>
                            <p className="text-xs text-gray-500 leading-relaxed">{confirmDialog.message}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={() => setConfirmDialog(null)}
                                className="py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={confirmDialog.onConfirm}
                                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-sm font-bold text-white shadow-sm transition"
                            >
                                Ya, Hapus
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
