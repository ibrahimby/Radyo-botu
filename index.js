const { Client, GatewayIntentBits, ActivityType } = require('discord.js');const { spawn } = require('child_process');
const {
  joinVoiceChannel, createAudioPlayer, createAudioResource, getVoiceConnection,
  AudioPlayerStatus, VoiceConnectionStatus, entersState,
} = require('@discordjs/voice');
const RADYOLAR = require('./radyolar.js')
const VARSAYILAN_URL = 'https://www.youtube.com/watch?v=z097jPyKeeo'; // URL yazılmazsa bu çalar
const TOKEN = process.env.DISCORD_TOKEN;
if (!TOKEN) {
  console.error('Token yok! .env dosyasına şunu yaz: DISCORD_TOKEN=tokenin');
  process.exit(1);
}

// İsteğe bağlı: bot açılınca kendi girip radyoyu başlatsın (boş bırakırsan !radyo beklenir)
// Kanal ID'si için: Discord'da Geliştirici Modu'nu aç, ses kanalına sağ tıkla > Kanal ID'sini Kopyala
const OTOMATIK_SUNUCU_ID = '';
const OTOMATIK_KANAL_ID = '';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const player = createAudioPlayer();
let ytSurec = null;
let suankiUrl = null;   // doluyken radyo sürekli çalar, !dur ile boşalır
let hedefKanal = null;  // { guildId, channelId, adapterCreator } doluyken bot kanalda kalır, !cik ile boşalır

function kaynakOlustur(url) {
  if (ytSurec) { ytSurec.kill(); ytSurec = null; }
  if (/youtube\.com|youtu\.be/i.test(url)) {
    // yt-dlp kurulu olmalı: winget install yt-dlp
    ytSurec = spawn('yt-dlp', ['-f', 'bestaudio', '-o', '-', '--no-playlist', '-q', url]);
    ytSurec.on('error', () => console.error('yt-dlp bulunamadı. Kur: winget install yt-dlp'));
    ytSurec.stderr.on('data', (d) => console.error('yt-dlp:', d.toString()));
    return createAudioResource(ytSurec.stdout);
  }
  return createAudioResource(url);
}

function kanalaBaglan() {
  if (!hedefKanal) return;
  const baglanti = joinVoiceChannel({
    channelId: hedefKanal.channelId,
    guildId: hedefKanal.guildId,
    adapterCreator: hedefKanal.adapterCreator,
  });
  baglanti.subscribe(player);

  baglanti.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      // Kanal değiştirildiyse Discord kendi toparlar
      await Promise.race([
        entersState(baglanti, VoiceConnectionStatus.Signalling, 5000),
        entersState(baglanti, VoiceConnectionStatus.Connecting, 5000),
      ]);
    } catch {
      // Atıldıysa ya da koptuysa: 5 saniye sonra aynı kanala geri dön
      baglanti.destroy();
      setTimeout(kanalaBaglan, 5000);
    }
  });
  return baglanti;
}

function radyoyuAc(url) {
  suankiUrl = url;
  player.play(kaynakOlustur(url));
}

player.on('error', (e) => console.error('Yayın hatası:', e.message));

// Yayın biterse ya da kopar ise 3 saniye sonra aynı linki tekrar aç
player.on(AudioPlayerStatus.Idle, () => {
  if (!suankiUrl) return;
  const url = suankiUrl;
  setTimeout(() => { if (suankiUrl === url) player.play(kaynakOlustur(url)); }, 3000);
});

client.once('clientReady', () => {
  console.log(`Giriş yapıldı: ${client.user.tag}`);

  client.user.setPresence({
    activities: [{ name: 'ZaRoG Dinliyor🥳', type: ActivityType.Playing }],
    status: 'online',
  });
});

client.on('messageCreate', (msg) => {
  if (msg.author.bot || !msg.guild) return;

  const [komut, link] = msg.content.trim().split(/\s+/);

  if (komut === '!radyo') {
    const kanal = msg.member.voice.channel;
    if (!kanal) return msg.reply('Önce bir ses kanalına gir.');

    const url = link || VARSAYILAN_URL;
    if (!/^https?:\/\//i.test(url)) return msg.reply('Geçerli bir link yaz. Örnek: `!radyo https://site.com/yayin`');

    hedefKanal = {
      guildId: msg.guild.id, channelId: kanal.id, adapterCreator: msg.guild.voiceAdapterCreator,
    };
    if (!getVoiceConnection(msg.guild.id)) kanalaBaglan();
    else joinVoiceChannel(hedefKanal); // başka kanaldaysa yeni kanala taşı

    radyoyuAc(url);
    msg.reply(`📻 Çalıyor: ${url}`);
  }

  if (komut === '!dur') {
    suankiUrl = null;
    player.stop();
    if (ytSurec) { ytSurec.kill(); ytSurec = null; }
    msg.reply('⏹️ Radyo durdu, kanalda bekliyorum. Çıkmam için `!cik` yaz.');
  }

  if (komut === '!cik') {
    suankiUrl = null;
    hedefKanal = null;
    player.stop();
    if (ytSurec) { ytSurec.kill(); ytSurec = null; }
    getVoiceConnection(msg.guild.id)?.destroy();
    msg.reply('👋 Kanaldan çıktım.');
  }
});
client.login(TOKEN);
