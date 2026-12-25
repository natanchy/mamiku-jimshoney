import { useEffect, useState } from "react";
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
};

const emptyVariant = {
    nama_warna: "",
    stok: 0,
    gambar: "",
};

const formatRupiah = (n) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(Number(n || 0));

export default function AdminPage() {
    const [session, setSession] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loginError, setLoginError] = useState("");

    const [tab, setTab] = useState("produk");
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [variants, setVariants] = useState([]);
    const [search, setSearch] = useState("");
    const [store, setStore] = useState({
        id: 1,
        nama_toko: "",
        tagline: "",
        teks_banner: "",
        no_wa_admin: "",
        instagram_url: "",
    });

    const [showModal, setShowModal] = useState(false);
    const [isEdit, setIsEdit] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [newVariant, setNewVariant] = useState(emptyVariant);
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState("");

    const notify = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(""), 3000);
    };

    useEffect(() => {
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
    };

    useEffect(() => {
        if (session) loadData();
    }, [session]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoginError("");
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setLoginError(error.message);
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
    };

    const openAdd = () => {
        setIsEdit(false);
        setForm({
            ...emptyForm,
            id_kategori: categories[0]?.id_kategori ?? 1,
        });
        setNewVariant(emptyVariant);
        setShowModal(true);
    };

    const openEdit = (item) => {
        setIsEdit(true);
        setForm({
            kd_brg: item.kd_brg,
            id_kategori: item.id_kategori ?? 1,
            nama_brg: item.nama_brg ?? "",
            harga: item.harga ?? "",
            harga_promo: item.harga_promo ?? "",
            deskripsi: item.deskripsi ?? "",
            gambar_utama: item.gambar_utama ?? "",
            status_stok: item.status_stok ?? "ready",
        });
        setNewVariant(emptyVariant);
        setShowModal(true);
    };

    const uploadToBucket = async (file, prefix) => {
        setUploading(true);
        const ext = file.name.split(".").pop();
        const fileName = `${prefix}-${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
            .from("produk")
            .upload(fileName, file, { upsert: true });

        setUploading(false);
        if (uploadError) {
            notify("Gagal upload: " + uploadError.message);
            return null;
        }

        const { data } = supabase.storage.from("produk").getPublicUrl(fileName);
        notify("Foto berhasil diupload!");
        return data.publicUrl;
    };

    const handleUploadImage = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const url = await uploadToBucket(file, form.kd_brg || "produk");
        if (url) setForm((prev) => ({ ...prev, gambar_utama: url }));
    };

    const handleSaveProduct = async (e) => {
        e.preventDefault();
        setSaving(true);
        const payload = {
            kd_brg: form.kd_brg.trim(),
            id_kategori: Number(form.id_kategori),
            nama_brg: form.nama_brg.trim(),
            harga: Number(form.harga),
            harga_promo: form.harga_promo ? Number(form.harga_promo) : null,
            deskripsi: form.deskripsi.trim(),
            gambar_utama: form.gambar_utama.trim() || null,
            status_stok: form.status_stok,
        };

        const { error } = isEdit
            ? await supabase.from("barang").update(payload).eq("kd_brg", form.kd_brg)
            : await supabase.from("barang").insert(payload);

        setSaving(false);
        if (error) {
            notify("Gagal simpan: " + error.message);
            return;
        }
        setShowModal(false);
        notify(isEdit ? "Produk diperbarui!" : "Produk ditambahkan!");
        loadData();
    };

    const handleAddVariant = async () => {
        if (!newVariant.nama_warna.trim()) {
            notify("Nama warna wajib diisi.");
            return;
        }
        const { error } = await supabase.from("varian_barang").insert({
            kd_brg: form.kd_brg,
            nama_warna: newVariant.nama_warna.trim(),
            stok: Number(newVariant.stok || 0),
            gambar: newVariant.gambar.trim() || null,
        });
        if (error) {
            notify("Gagal tambah warna: " + error.message);
            return;
        }
        setNewVariant(emptyVariant);
        notify("Varian warna ditambahkan!");
        loadData();
    };

    const handleUpdateVariant = async (id_varian, updates) => {
        const { error } = await supabase
            .from("varian_barang")
            .update(updates)
            .eq("id_varian", id_varian);
        if (error) {
            notify("Gagal update warna: " + error.message);
            return;
        }
        notify("Varian diperbarui!");
        loadData();
    };

    const handleUploadVariantImage = async (e, id_varian) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const url = await uploadToBucket(file, `${form.kd_brg}-v${id_varian}`);
        if (url) handleUpdateVariant(id_varian, { gambar: url });
    };

    const handleDeleteVariant = async (id_varian, nama_warna) => {
        if (!confirm(`Hapus warna ${nama_warna}?`)) return;
        const { error } = await supabase
            .from("varian_barang")
            .delete()
            .eq("id_varian", id_varian);
        if (error) {
            notify("Gagal hapus warna: " + error.message);
            return;
        }
        notify("Varian warna dihapus.");
        loadData();
    };

    const handleDelete = async (kd_brg) => {
        if (!confirm(`Hapus produk ${kd_brg}?`)) return;
        const { error } = await supabase.from("barang").delete().eq("kd_brg", kd_brg);
        if (error) {
            notify("Gagal hapus: " + error.message);
            return;
        }
        notify("Produk dihapus.");
        loadData();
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
            notify("Gagal simpan pengaturan: " + error.message);
            return;
        }
        notify("Pengaturan toko disimpan!");
    };

    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-pink-50 text-pink-700 font-medium">
                Memuat...
            </div>
        );
    }

    if (!session) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-pink-50 p-4">
                <form
                    onSubmit={handleLogin}
                    className="w-full max-w-sm bg-white rounded-2xl shadow-lg p-6 space-y-4 border border-pink-100"
                >
                    <div className="text-center">
                        <h1 className="text-xl font-bold text-gray-900">Admin Mamiku JimsHoney</h1>
                        <p className="text-sm text-gray-500 mt-1">Masuk untuk mengelola katalog</p>
                    </div>
                    {loginError && (
                        <div className="text-sm bg-red-50 text-red-600 p-2.5 rounded-lg border border-red-200">
                            {loginError}
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                            placeholder="mamikujimshoney.admin@gmail.com"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                        <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
                        />
                    </div>
                    <button
                        type="submit"
                        className="w-full bg-pink-600 hover:bg-pink-700 text-white font-medium py-2.5 rounded-lg transition"
                    >
                        Login
                    </button>
                    <a href="/" className="block text-center text-xs text-gray-500 hover:text-pink-600">
                        ← Kembali ke Katalog
                    </a>
                </form>
            </div>
        );
    }

    const catMap = Object.fromEntries(categories.map((c) => [c.id_kategori, c.nama_kategori]));
    const filtered = products.filter(
        (p) =>
            p.nama_brg?.toLowerCase().includes(search.toLowerCase()) ||
            p.kd_brg?.toLowerCase().includes(search.toLowerCase())
    );
    const currentVariants = variants.filter((v) => v.kd_brg === form.kd_brg);

    return (
        <div className="min-h-screen bg-gray-50 text-gray-800">
            {toast && (
                <div className="fixed bottom-5 right-5 z-[60] bg-gray-900 text-white text-sm px-4 py-2.5 rounded-lg shadow-lg">
                    {toast}
                </div>
            )}

            <header className="bg-white border-b sticky top-0 z-20">
                <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                        <h1 className="font-bold text-lg text-pink-600">Admin Panel</h1>
                        <p className="text-xs text-gray-500">{session.user.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <a
                            href="/"
                            className="text-sm px-3 py-1.5 rounded-lg border hover:bg-gray-50 transition"
                        >
                            Lihat Web
                        </a>
                        <button
                            onClick={handleLogout}
                            className="text-sm px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition"
                        >
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
                <div className="flex gap-2">
                    <button
                        onClick={() => setTab("produk")}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === "produk"
                                ? "bg-pink-600 text-white"
                                : "bg-white border text-gray-600 hover:bg-gray-50"
                            }`}
                    >
                        Produk ({products.length})
                    </button>
                    <button
                        onClick={() => setTab("toko")}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === "toko"
                                ? "bg-pink-600 text-white"
                                : "bg-white border text-gray-600 hover:bg-gray-50"
                            }`}
                    >
                        Pengaturan Toko
                    </button>
                </div>

                {tab === "produk" && (
                    <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
                        <div className="p-4 border-b flex flex-wrap gap-3 items-center justify-between">
                            <input
                                type="text"
                                placeholder="Cari kode atau nama produk..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="border rounded-lg px-3 py-2 text-sm w-full sm:w-72 focus:outline-none focus:ring-2 focus:ring-pink-400"
                            />
                            <button
                                onClick={openAdd}
                                className="bg-pink-600 hover:bg-pink-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
                            >
                                + Tambah Produk
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Foto</th>
                                        <th className="px-4 py-3">Kode</th>
                                        <th className="px-4 py-3">Nama Produk</th>
                                        <th className="px-4 py-3">Kategori</th>
                                        <th className="px-4 py-3">Warna</th>
                                        <th className="px-4 py-3">Harga</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {filtered.map((item) => {
                                        const countWarna = variants.filter((v) => v.kd_brg === item.kd_brg).length;
                                        return (
                                            <tr key={item.kd_brg} className="hover:bg-gray-50">
                                                <td className="px-4 py-2.5">
                                                    {item.gambar_utama ? (
                                                        <img
                                                            src={item.gambar_utama}
                                                            alt={item.nama_brg}
                                                            className="w-11 h-11 object-cover rounded-lg border"
                                                        />
                                                    ) : (
                                                        <div className="w-11 h-11 rounded-lg bg-pink-50 border flex items-center justify-center text-xs text-pink-400">
                                                            No img
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5 font-mono text-xs">{item.kd_brg}</td>
                                                <td className="px-4 py-2.5 font-medium">{item.nama_brg}</td>
                                                <td className="px-4 py-2.5 text-gray-600">
                                                    {catMap[item.id_kategori] || "-"}
                                                </td>
                                                <td className="px-4 py-2.5 text-xs text-gray-600">
                                                    {countWarna} warna
                                                </td>
                                                <td className="px-4 py-2.5">
                                                    <div className="font-medium text-pink-600">
                                                        {formatRupiah(item.harga_promo || item.harga)}
                                                    </div>
                                                    {item.harga_promo && (
                                                        <div className="text-xs text-gray-400 line-through">
                                                            {formatRupiah(item.harga)}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5">
                                                    <span
                                                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${item.status_stok === "ready"
                                                                ? "bg-emerald-50 text-emerald-700"
                                                                : item.status_stok === "preorder"
                                                                    ? "bg-amber-50 text-amber-700"
                                                                    : "bg-gray-100 text-gray-600"
                                                            }`}
                                                    >
                                                        {item.status_stok}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                                                    <button
                                                        onClick={() => openEdit(item)}
                                                        className="text-xs px-2.5 py-1 rounded border border-blue-200 text-blue-600 hover:bg-blue-50"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(item.kd_brg)}
                                                        className="text-xs px-2.5 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50"
                                                    >
                                                        Hapus
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {filtered.length === 0 && (
                                        <tr>
                                            <td colSpan="8" className="text-center py-8 text-gray-400">
                                                Produk tidak ditemukan.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {tab === "toko" && (
                    <form
                        onSubmit={handleSaveStore}
                        className="bg-white rounded-xl border shadow-sm p-5 max-w-xl space-y-4"
                    >
                        <div>
                            <label className="block text-sm font-medium mb-1">Nama Toko</label>
                            <input
                                type="text"
                                value={store.nama_toko || ""}
                                onChange={(e) => setStore({ ...store, nama_toko: e.target.value })}
                                className="w-full border rounded-lg px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Tagline</label>
                            <input
                                type="text"
                                value={store.tagline || ""}
                                onChange={(e) => setStore({ ...store, tagline: e.target.value })}
                                className="w-full border rounded-lg px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Teks Banner</label>
                            <textarea
                                rows="3"
                                value={store.teks_banner || ""}
                                onChange={(e) => setStore({ ...store, teks_banner: e.target.value })}
                                className="w-full border rounded-lg px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">No. WhatsApp Admin</label>
                            <input
                                type="text"
                                value={store.no_wa_admin || ""}
                                onChange={(e) => setStore({ ...store, no_wa_admin: e.target.value })}
                                className="w-full border rounded-lg px-3 py-2 text-sm"
                                placeholder="628xxxxxxxxxx"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">URL Instagram</label>
                            <input
                                type="text"
                                value={store.instagram_url || ""}
                                onChange={(e) => setStore({ ...store, instagram_url: e.target.value })}
                                className="w-full border rounded-lg px-3 py-2 text-sm"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={saving}
                            className="bg-pink-600 hover:bg-pink-700 disabled:opacity-60 text-white text-sm font-medium px-5 py-2 rounded-lg"
                        >
                            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
                        </button>
                    </form>
                )}
            </main>

            {showModal && (
                <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-5 shadow-xl">
                        <form onSubmit={handleSaveProduct} className="space-y-3">
                            <div className="flex items-center justify-between border-b pb-2">
                                <h2 className="font-bold text-lg">
                                    {isEdit ? `Edit ${form.kd_brg}` : "Tambah Produk Baru"}
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="text-gray-400 hover:text-gray-700 text-xl leading-none"
                                >
                                    ×
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium mb-1">Kode Barang</label>
                                    <input
                                        type="text"
                                        required
                                        disabled={isEdit}
                                        value={form.kd_brg}
                                        onChange={(e) => setForm({ ...form, kd_brg: e.target.value })}
                                        placeholder="JH018"
                                        className="w-full border rounded-lg px-3 py-2 text-sm disabled:bg-gray-100"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium mb-1">Kategori</label>
                                    <select
                                        value={form.id_kategori}
                                        onChange={(e) => setForm({ ...form, id_kategori: e.target.value })}
                                        className="w-full border rounded-lg px-3 py-2 text-sm bg-white"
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
                                <label className="block text-xs font-medium mb-1">Nama Produk</label>
                                <input
                                    type="text"
                                    required
                                    value={form.nama_brg}
                                    onChange={(e) => setForm({ ...form, nama_brg: e.target.value })}
                                    className="w-full border rounded-lg px-3 py-2 text-sm"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium mb-1">Harga Normal (Rp)</label>
                                    <input
                                        type="number"
                                        required
                                        value={form.harga}
                                        onChange={(e) => setForm({ ...form, harga: e.target.value })}
                                        className="w-full border rounded-lg px-3 py-2 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium mb-1">Harga Promo (Opsional)</label>
                                    <input
                                        type="number"
                                        value={form.harga_promo}
                                        onChange={(e) => setForm({ ...form, harga_promo: e.target.value })}
                                        className="w-full border rounded-lg px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium mb-1">Status Stok</label>
                                <select
                                    value={form.status_stok}
                                    onChange={(e) => setForm({ ...form, status_stok: e.target.value })}
                                    className="w-full border rounded-lg px-3 py-2 text-sm bg-white"
                                >
                                    <option value="ready">ready</option>
                                    <option value="preorder">preorder</option>
                                    <option value="habis">habis</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-medium mb-1">Deskripsi</label>
                                <textarea
                                    rows="2"
                                    value={form.deskripsi}
                                    onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                                    className="w-full border rounded-lg px-3 py-2 text-sm"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="block text-xs font-medium">Foto Utama Produk</label>
                                <div className="flex items-center gap-3">
                                    {form.gambar_utama && (
                                        <img
                                            src={form.gambar_utama}
                                            alt="Preview"
                                            className="w-16 h-16 object-cover rounded-lg border shrink-0"
                                        />
                                    )}
                                    <div className="flex-1 space-y-1.5">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleUploadImage}
                                            className="block w-full text-xs text-gray-600"
                                        />
                                        <input
                                            type="text"
                                            value={form.gambar_utama}
                                            onChange={(e) => setForm({ ...form, gambar_utama: e.target.value })}
                                            placeholder="Atau paste URL gambar utama"
                                            className="w-full border rounded-lg px-3 py-1.5 text-xs"
                                        />
                                    </div>
                                </div>
                                {uploading && <p className="text-xs text-pink-600">Mengupload foto...</p>}
                            </div>

                            <div className="flex justify-end gap-2 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 text-sm rounded-lg border hover:bg-gray-50"
                                >
                                    Tutup
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving || uploading}
                                    className="px-4 py-2 text-sm rounded-lg bg-pink-600 hover:bg-pink-700 text-white font-medium disabled:opacity-60"
                                >
                                    {saving ? "Menyimpan..." : "Simpan Produk"}
                                </button>
                            </div>
                        </form>

                        {isEdit && (
                            <div className="border-t pt-4 space-y-3">
                                <h3 className="font-bold text-sm text-gray-800">
                                    Varian Warna ({currentVariants.length})
                                </h3>

                                <div className="space-y-2">
                                    {currentVariants.map((v) => (
                                        <div
                                            key={v.id_varian}
                                            className="flex flex-wrap items-center gap-2 bg-gray-50 p-2.5 rounded-lg border"
                                        >
                                            {v.gambar ? (
                                                <img
                                                    src={v.gambar}
                                                    alt={v.nama_warna}
                                                    className="w-10 h-10 object-cover rounded border"
                                                />
                                            ) : (
                                                <div className="w-10 h-10 rounded bg-pink-50 border flex items-center justify-center text-[10px] text-pink-400">
                                                    No img
                                                </div>
                                            )}
                                            <div className="flex-1 min-w-[120px]">
                                                <div className="text-sm font-medium">{v.nama_warna}</div>
                                                <label className="text-[11px] text-blue-600 cursor-pointer hover:underline">
                                                    Upload foto
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        onChange={(e) => handleUploadVariantImage(e, v.id_varian)}
                                                        className="hidden"
                                                    />
                                                </label>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-xs text-gray-500">Stok:</span>
                                                <input
                                                    type="number"
                                                    defaultValue={v.stok ?? 0}
                                                    onBlur={(e) =>
                                                        handleUpdateVariant(v.id_varian, {
                                                            stok: Number(e.target.value || 0),
                                                        })
                                                    }
                                                    className="w-16 border rounded px-2 py-1 text-xs bg-white"
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteVariant(v.id_varian, v.nama_warna)}
                                                className="text-xs px-2 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50"
                                            >
                                                Hapus
                                            </button>
                                        </div>
                                    ))}
                                    {currentVariants.length === 0 && (
                                        <p className="text-xs text-gray-400">Belum ada varian warna.</p>
                                    )}
                                </div>

                                <div className="bg-pink-50/60 p-3 rounded-lg border border-pink-100 space-y-2">
                                    <p className="text-xs font-medium text-pink-700">+ Tambah Warna Baru</p>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                        <input
                                            type="text"
                                            placeholder="Nama warna (mis. Black)"
                                            value={newVariant.nama_warna}
                                            onChange={(e) =>
                                                setNewVariant({ ...newVariant, nama_warna: e.target.value })
                                            }
                                            className="border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                                        />
                                        <input
                                            type="number"
                                            placeholder="Stok"
                                            value={newVariant.stok}
                                            onChange={(e) =>
                                                setNewVariant({ ...newVariant, stok: e.target.value })
                                            }
                                            className="border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleAddVariant}
                                            className="bg-pink-600 hover:bg-pink-700 text-white text-xs font-medium px-3 py-1.5 rounded-lg"
                                        >
                                            Tambah Warna
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}