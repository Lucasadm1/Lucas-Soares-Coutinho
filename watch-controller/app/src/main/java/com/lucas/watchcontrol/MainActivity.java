package com.lucas.watchcontrol;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.text.SimpleDateFormat;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Queue;
import java.util.UUID;

/**
 * Controle genérico de relógio Bluetooth LE, sem depender do app do fabricante.
 * Escaneia, conecta, lista todos os serviços/características GATT e permite
 * ler, escrever (hex) e assinar notificações. Tem atalhos para os serviços
 * padrão (bateria, alerta/vibrar, hora, batimentos, info do aparelho).
 */
@SuppressLint("MissingPermission")
@SuppressWarnings("deprecation")
public class MainActivity extends Activity {

    private static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final String BASE_SUFFIX = "-0000-1000-8000-00805f9b34fb";

    private static final Map<String, String> NAMES = new HashMap<>();
    static {
        NAMES.put("1800", "Acesso Genérico");
        NAMES.put("1801", "Atributo Genérico");
        NAMES.put("1802", "Alerta Imediato");
        NAMES.put("1805", "Hora Atual");
        NAMES.put("180A", "Info do Aparelho");
        NAMES.put("180D", "Batimentos");
        NAMES.put("180F", "Bateria");
        NAMES.put("1811", "Notificação de Alerta");
        NAMES.put("2A00", "Nome");
        NAMES.put("2A06", "Nível de Alerta");
        NAMES.put("2A19", "Nível de Bateria");
        NAMES.put("2A24", "Modelo");
        NAMES.put("2A25", "Nº de Série");
        NAMES.put("2A26", "Firmware");
        NAMES.put("2A27", "Hardware");
        NAMES.put("2A28", "Software");
        NAMES.put("2A29", "Fabricante");
        NAMES.put("2A2B", "Hora Atual");
        NAMES.put("2A37", "Medida de Batimentos");
    }

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final SimpleDateFormat clock = new SimpleDateFormat("HH:mm:ss", Locale.getDefault());

    private BluetoothAdapter btAdapter;
    private BluetoothGatt gatt;
    private boolean scanning;
    private boolean inGattView;

    private final ArrayList<BluetoothDevice> devices = new ArrayList<>();
    private final ArrayList<Integer> rssis = new ArrayList<>();
    private final ArrayList<BluetoothGattCharacteristic> chars = new ArrayList<>();
    private final ArrayList<String> rows = new ArrayList<>();

    private ArrayAdapter<String> rowsAdapter;
    private ListView listView;
    private TextView logView;
    private ScrollView logScroll;
    private TextView status;
    private Button scanBtn;
    private HorizontalScrollView quickBar;
    private final StringBuilder logText = new StringBuilder();

    // Fila de operações GATT (o Android só aceita uma por vez).
    private final Queue<Runnable> opQueue = new ArrayDeque<>();
    private boolean busy;
    private int opId;

    // ---------------------------------------------------------------- UI

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        BluetoothManager bm = (BluetoothManager) getSystemService(Context.BLUETOOTH_SERVICE);
        btAdapter = bm == null ? null : bm.getAdapter();

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(8), dp(28), dp(8), dp(8));

        status = new TextView(this);
        status.setTextSize(15);
        status.setTypeface(Typeface.DEFAULT_BOLD);
        status.setPadding(dp(4), dp(4), dp(4), dp(4));
        root.addView(status);

        LinearLayout top = new LinearLayout(this);
        scanBtn = btn("Escanear", v -> toggleScan());
        Button disc = btn("Desconectar", v -> disconnect());
        Button copy = btn("Copiar log", v -> copyLog());
        top.addView(scanBtn, weight());
        top.addView(disc, weight());
        top.addView(copy, weight());
        root.addView(top);

        quickBar = new HorizontalScrollView(this);
        LinearLayout q = new LinearLayout(this);
        q.addView(btn("Bateria", v -> quickBattery()));
        q.addView(btn("Vibrar", v -> quickAlert(2)));
        q.addView(btn("Parar", v -> quickAlert(0)));
        q.addView(btn("Sincronizar hora", v -> quickTime()));
        q.addView(btn("Batimentos", v -> quickHeart()));
        q.addView(btn("Info", v -> quickInfo()));
        q.addView(btn("Ouvir tudo", v -> listenAll()));
        quickBar.addView(q);
        quickBar.setVisibility(View.GONE);
        root.addView(quickBar);

        listView = new ListView(this);
        rowsAdapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, rows);
        listView.setAdapter(rowsAdapter);
        listView.setOnItemClickListener((p, v, pos, id) -> {
            if (inGattView) onCharacteristic(chars.get(pos));
            else connect(devices.get(pos));
        });
        root.addView(listView, new LinearLayout.LayoutParams(-1, 0, 1f));

        logView = new TextView(this);
        logView.setTypeface(Typeface.MONOSPACE);
        logView.setTextSize(11);
        logView.setPadding(dp(4), dp(4), dp(4), dp(4));
        logScroll = new ScrollView(this);
        logScroll.addView(logView);
        root.addView(logScroll, new LinearLayout.LayoutParams(-1, 0, 1f));

        setContentView(root);
        setStatus("Desconectado");

        if (btAdapter == null) {
            log("Este aparelho não tem Bluetooth.");
        } else {
            requestPerms();
        }
    }

    private Button btn(String t, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setOnClickListener(l);
        return b;
    }

    private LinearLayout.LayoutParams weight() {
        return new LinearLayout.LayoutParams(0, -2, 1f);
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density);
    }

    private void setStatus(String s) {
        status.setText(s);
    }

    private void log(String s) {
        String line = "[" + clock.format(new Date()) + "] " + s + "\n";
        logText.append(line);
        ui.post(() -> {
            logView.append(line);
            logScroll.post(() -> logScroll.fullScroll(View.FOCUS_DOWN));
        });
    }

    private void copyLog() {
        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        cm.setPrimaryClip(ClipData.newPlainText("log", logText.toString()));
        Toast.makeText(this, "Log copiado", Toast.LENGTH_SHORT).show();
    }

    // ------------------------------------------------------- permissões

    private void requestPerms() {
        ArrayList<String> need = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 31) {
            need.add(Manifest.permission.BLUETOOTH_SCAN);
            need.add(Manifest.permission.BLUETOOTH_CONNECT);
        } else {
            need.add(Manifest.permission.ACCESS_FINE_LOCATION);
        }
        ArrayList<String> missing = new ArrayList<>();
        for (String p : need) {
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) missing.add(p);
        }
        if (!missing.isEmpty()) requestPermissions(missing.toArray(new String[0]), 1);
    }

    private boolean hasPerms() {
        if (Build.VERSION.SDK_INT >= 31) {
            return checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED
                    && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
        }
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    // -------------------------------------------------------------- scan

    private void toggleScan() {
        if (scanning) {
            stopScan();
            return;
        }
        if (btAdapter == null || !btAdapter.isEnabled()) {
            Toast.makeText(this, "Ligue o Bluetooth", Toast.LENGTH_SHORT).show();
            return;
        }
        if (!hasPerms()) {
            requestPerms();
            return;
        }
        showDevices();
        devices.clear();
        rssis.clear();
        rows.clear();
        rowsAdapter.notifyDataSetChanged();
        scanning = true;
        scanBtn.setText("Parar scan");
        btAdapter.getBluetoothLeScanner().startScan(scanCb);
        log("Escaneando... (toque no relógio para conectar)");
        ui.postDelayed(this::stopScan, 15000);
    }

    private void stopScan() {
        if (!scanning) return;
        scanning = false;
        scanBtn.setText("Escanear");
        try {
            btAdapter.getBluetoothLeScanner().stopScan(scanCb);
        } catch (Exception ignored) {
        }
    }

    private final ScanCallback scanCb = new ScanCallback() {
        @Override
        public void onScanResult(int type, ScanResult r) {
            BluetoothDevice d = r.getDevice();
            int idx = devices.indexOf(d);
            if (idx < 0) {
                devices.add(d);
                rssis.add(r.getRssi());
            } else {
                rssis.set(idx, r.getRssi());
            }
            rebuildDeviceRows();
        }

        @Override
        public void onScanFailed(int code) {
            log("Falha no scan: " + code);
        }
    };

    private void rebuildDeviceRows() {
        rows.clear();
        for (int i = 0; i < devices.size(); i++) {
            BluetoothDevice d = devices.get(i);
            String n = d.getName() == null ? "(sem nome)" : d.getName();
            rows.add(n + "\n" + d.getAddress() + "   " + rssis.get(i) + " dBm");
        }
        rowsAdapter.notifyDataSetChanged();
    }

    private void showDevices() {
        inGattView = false;
        quickBar.setVisibility(View.GONE);
    }

    // ---------------------------------------------------------- conexão

    private void connect(BluetoothDevice d) {
        stopScan();
        disconnect();
        setStatus("Conectando a " + (d.getName() == null ? d.getAddress() : d.getName()) + "...");
        log("Conectando a " + d.getAddress());
        gatt = d.connectGatt(this, false, gattCb, BluetoothDevice.TRANSPORT_LE);
    }

    private void disconnect() {
        opQueue.clear();
        busy = false;
        if (gatt != null) {
            gatt.disconnect();
            gatt.close();
            gatt = null;
            log("Desconectado.");
        }
        setStatus("Desconectado");
    }

    private final BluetoothGattCallback gattCb = new BluetoothGattCallback() {
        @Override
        public void onConnectionStateChange(BluetoothGatt g, int st, int newState) {
            if (newState == BluetoothProfile.STATE_CONNECTED) {
                log("Conectado. Descobrindo serviços...");
                ui.post(() -> setStatus("Conectado — descobrindo serviços"));
                g.discoverServices();
            } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                log("Conexão encerrada (status " + st + ").");
                ui.post(() -> setStatus("Desconectado"));
                g.close();
                if (gatt == g) gatt = null;
            }
        }

        @Override
        public void onServicesDiscovered(BluetoothGatt g, int st) {
            chars.clear();
            ArrayList<String> r = new ArrayList<>();
            for (BluetoothGattService s : g.getServices()) {
                for (BluetoothGattCharacteristic c : s.getCharacteristics()) {
                    chars.add(c);
                    r.add(label(s.getUuid()) + "\n  " + label(c.getUuid()) + "  [" + props(c.getProperties()) + "]");
                    log("GATT svc=" + s.getUuid() + " char=" + c.getUuid() + " [" + props(c.getProperties()) + "]");
                }
            }
            log("Serviços descobertos: " + g.getServices().size() + ", características: " + chars.size());
            ui.post(() -> {
                inGattView = true;
                rows.clear();
                rows.addAll(r);
                rowsAdapter.notifyDataSetChanged();
                quickBar.setVisibility(View.VISIBLE);
                setStatus("Conectado — toque numa característica");
            });
        }

        @Override
        public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, int st) {
            if (Build.VERSION.SDK_INT >= 33) return;
            handleRead(c, c.getValue(), st);
        }

        @Override
        public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] v, int st) {
            handleRead(c, v, st);
        }

        @Override
        public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int st) {
            log("Escrita " + short16(c.getUuid()) + " → " + (st == 0 ? "OK" : "erro " + st));
            ui.post(MainActivity.this::next);
        }

        @Override
        public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int st) {
            log("Notificação " + short16(d.getCharacteristic().getUuid()) + " → " + (st == 0 ? "ativada" : "erro " + st));
            ui.post(MainActivity.this::next);
        }

        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
            if (Build.VERSION.SDK_INT >= 33) return;
            handleChanged(c, c.getValue());
        }

        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] v) {
            handleChanged(c, v);
        }
    };

    private void handleRead(BluetoothGattCharacteristic c, byte[] v, int st) {
        if (st == 0) log("Leitura " + label(c.getUuid()) + " = " + fmt(c.getUuid(), v));
        else log("Leitura " + label(c.getUuid()) + " falhou (" + st + ")");
        ui.post(this::next);
    }

    private void handleChanged(BluetoothGattCharacteristic c, byte[] v) {
        String s = fmt(c.getUuid(), v);
        if ("2A37".equals(short16(c.getUuid())) && v != null && v.length >= 2) {
            int bpm = (v[0] & 1) == 0 ? (v[1] & 0xFF) : ((v[1] & 0xFF) | ((v[2] & 0xFF) << 8));
            s += "  → " + bpm + " bpm";
        }
        log("NOTIFICAÇÃO " + label(c.getUuid()) + " = " + s);
    }

    // ------------------------------------------------- fila de operações

    private void enqueue(Runnable r) {
        opQueue.add(r);
        if (!busy) next();
    }

    private void next() {
        Runnable r = opQueue.poll();
        if (r == null) {
            busy = false;
            return;
        }
        busy = true;
        final int id = ++opId;
        ui.postDelayed(() -> {
            if (busy && id == opId) {
                log("(operação sem resposta, seguindo)");
                next();
            }
        }, 4000);
        r.run();
    }

    private void doRead(BluetoothGattCharacteristic c) {
        enqueue(() -> {
            if (gatt == null || !gatt.readCharacteristic(c)) {
                log("Não foi possível ler " + label(c.getUuid()));
                next();
            }
        });
    }

    private void doWrite(BluetoothGattCharacteristic c, byte[] data) {
        enqueue(() -> {
            if (gatt == null) {
                next();
                return;
            }
            boolean noResp = (c.getProperties() & BluetoothGattCharacteristic.PROPERTY_WRITE) == 0;
            c.setWriteType(noResp ? BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
                    : BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
            c.setValue(data);
            log("Enviando " + hex(data) + " para " + label(c.getUuid()));
            if (!gatt.writeCharacteristic(c)) {
                log("Falha ao iniciar escrita");
                next();
            }
        });
    }

    private void doNotify(BluetoothGattCharacteristic c, boolean on) {
        enqueue(() -> {
            if (gatt == null) {
                next();
                return;
            }
            gatt.setCharacteristicNotification(c, on);
            BluetoothGattDescriptor d = c.getDescriptor(CCCD);
            if (d == null) {
                log("Sem descritor CCCD em " + label(c.getUuid()));
                next();
                return;
            }
            boolean indicate = (c.getProperties() & BluetoothGattCharacteristic.PROPERTY_INDICATE) != 0
                    && (c.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) == 0;
            d.setValue(!on ? BluetoothGattDescriptor.DISABLE_NOTIFICATION_VALUE
                    : indicate ? BluetoothGattDescriptor.ENABLE_INDICATION_VALUE
                    : BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            if (!gatt.writeDescriptor(d)) {
                log("Falha ao escrever descritor");
                next();
            }
        });
    }

    // ---------------------------------------------- toque na característica

    private void onCharacteristic(BluetoothGattCharacteristic c) {
        int p = c.getProperties();
        ArrayList<String> opts = new ArrayList<>();
        ArrayList<Runnable> acts = new ArrayList<>();
        if ((p & BluetoothGattCharacteristic.PROPERTY_READ) != 0) {
            opts.add("Ler");
            acts.add(() -> doRead(c));
        }
        if ((p & (BluetoothGattCharacteristic.PROPERTY_WRITE | BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE)) != 0) {
            opts.add("Escrever (hex)");
            acts.add(() -> askWrite(c));
        }
        if ((p & (BluetoothGattCharacteristic.PROPERTY_NOTIFY | BluetoothGattCharacteristic.PROPERTY_INDICATE)) != 0) {
            opts.add("Ativar notificações");
            acts.add(() -> doNotify(c, true));
            opts.add("Desativar notificações");
            acts.add(() -> doNotify(c, false));
        }
        if (opts.isEmpty()) {
            Toast.makeText(this, "Sem operações disponíveis", Toast.LENGTH_SHORT).show();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle(label(c.getUuid()))
                .setItems(opts.toArray(new String[0]), (d, i) -> acts.get(i).run())
                .show();
    }

    private void askWrite(BluetoothGattCharacteristic c) {
        EditText et = new EditText(this);
        et.setHint("ex.: 02 ou 01 FF A0");
        et.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        new AlertDialog.Builder(this)
                .setTitle("Escrever em " + label(c.getUuid()))
                .setView(et)
                .setPositiveButton("Enviar", (d, w) -> {
                    byte[] data = parseHex(et.getText().toString());
                    if (data.length == 0) Toast.makeText(this, "Hex inválido", Toast.LENGTH_SHORT).show();
                    else doWrite(c, data);
                })
                .setNegativeButton("Cancelar", null)
                .show();
    }

    // ------------------------------------------------- atalhos padrão

    private BluetoothGattCharacteristic find(String short16) {
        for (BluetoothGattCharacteristic c : chars) {
            if (short16(c.getUuid()).equals(short16)) return c;
        }
        return null;
    }

    private void quickBattery() {
        BluetoothGattCharacteristic c = find("2A19");
        if (c == null) log("Este relógio não expõe o serviço padrão de bateria (2A19).");
        else doRead(c);
    }

    private void quickAlert(int level) {
        BluetoothGattCharacteristic c = find("2A06");
        if (c == null) log("Este relógio não expõe Alerta Imediato (2A06). Use a lista e teste outras características.");
        else doWrite(c, new byte[]{(byte) level});
    }

    private void quickTime() {
        BluetoothGattCharacteristic c = find("2A2B");
        if (c == null) {
            log("Este relógio não expõe Hora Atual padrão (2A2B).");
            return;
        }
        Calendar t = Calendar.getInstance();
        int dow = t.get(Calendar.DAY_OF_WEEK); // 1=domingo
        dow = dow == Calendar.SUNDAY ? 7 : dow - 1; // 1=segunda ... 7=domingo
        int y = t.get(Calendar.YEAR);
        byte[] v = new byte[]{
                (byte) (y & 0xFF), (byte) (y >> 8),
                (byte) (t.get(Calendar.MONTH) + 1), (byte) t.get(Calendar.DAY_OF_MONTH),
                (byte) t.get(Calendar.HOUR_OF_DAY), (byte) t.get(Calendar.MINUTE), (byte) t.get(Calendar.SECOND),
                (byte) dow, (byte) (t.get(Calendar.MILLISECOND) * 256 / 1000), 1};
        doWrite(c, v);
    }

    private void quickHeart() {
        BluetoothGattCharacteristic c = find("2A37");
        if (c == null) log("Este relógio não expõe batimentos padrão (2A37).");
        else doNotify(c, true);
    }

    private void listenAll() {
        int n = 0;
        for (BluetoothGattCharacteristic c : chars) {
            if ((c.getProperties() & (BluetoothGattCharacteristic.PROPERTY_NOTIFY
                    | BluetoothGattCharacteristic.PROPERTY_INDICATE)) != 0) {
                doNotify(c, true);
                n++;
            }
        }
        log("Ouvindo " + n + " canais com notificação...");
    }

    private void quickInfo() {
        String[] ids = {"2A29", "2A24", "2A25", "2A26", "2A27", "2A28", "2A00"};
        boolean any = false;
        for (String id : ids) {
            BluetoothGattCharacteristic c = find(id);
            if (c != null && (c.getProperties() & BluetoothGattCharacteristic.PROPERTY_READ) != 0) {
                doRead(c);
                any = true;
            }
        }
        if (!any) log("Sem informações padrão do aparelho.");
    }

    // ----------------------------------------------------------- utilitários

    private static String short16(UUID u) {
        String s = u.toString().toLowerCase(Locale.ROOT);
        if (s.endsWith(BASE_SUFFIX) && s.startsWith("0000")) return s.substring(4, 8).toUpperCase(Locale.ROOT);
        return u.toString().toUpperCase(Locale.ROOT);
    }

    private static String label(UUID u) {
        String s = short16(u);
        String n = NAMES.get(s);
        return n == null ? s : s + " " + n;
    }

    private static String props(int p) {
        StringBuilder sb = new StringBuilder();
        if ((p & BluetoothGattCharacteristic.PROPERTY_READ) != 0) sb.append("R ");
        if ((p & BluetoothGattCharacteristic.PROPERTY_WRITE) != 0) sb.append("W ");
        if ((p & BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0) sb.append("Wnr ");
        if ((p & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0) sb.append("N ");
        if ((p & BluetoothGattCharacteristic.PROPERTY_INDICATE) != 0) sb.append("I ");
        return sb.toString().trim();
    }

    private static String hex(byte[] v) {
        if (v == null) return "";
        StringBuilder sb = new StringBuilder();
        for (byte b : v) sb.append(String.format("%02X ", b));
        return sb.toString().trim();
    }

    private static String fmt(UUID u, byte[] v) {
        if (v == null) return "(vazio)";
        String id = short16(u);
        if (id.equals("2A19") && v.length >= 1) return (v[0] & 0xFF) + "%";
        boolean text = v.length > 0;
        for (byte b : v) if (b < 32 || b > 126) text = false;
        return hex(v) + (text ? "  \"" + new String(v) + "\"" : "");
    }

    private static byte[] parseHex(String s) {
        String clean = s.replaceAll("(?i)0x", "").replaceAll("[^0-9A-Fa-f]", "");
        if (clean.length() == 0 || clean.length() % 2 != 0) return new byte[0];
        byte[] out = new byte[clean.length() / 2];
        for (int i = 0; i < out.length; i++) {
            out[i] = (byte) Integer.parseInt(clean.substring(i * 2, i * 2 + 2), 16);
        }
        return out;
    }

    @Override
    protected void onDestroy() {
        stopScan();
        if (gatt != null) {
            gatt.close();
            gatt = null;
        }
        super.onDestroy();
    }
}
