# Local AI Detector

Bir metnin yüzde kaçının AI yazısına benzediğini tahmin eden, AI’ye benzeyen paragrafları ve cümleleri metnin üzerinde işaretleyen araç. Bütünüyle tarayıcıda çalışır, metnin bilgisayarından çıkmaz. Türkçe, İngilizce ve Almanca.

**[Aracı aç](https://yalinmertdurmaz.github.io/local-ai-detector/?lang=tr)** · [English](README.md)

![Sonuç sayfası: üstte yüzde, altında belgenin haritası ve AI’ye benzeyen cümleleri işaretli metin](assets/screenshot.tr.png)

- **Metnin sende kalır.** Bütün hesap tarayıcıda yapılır. Sayfa kendi adresinden başka hiçbir yere bağlanmaz.
- **Akademik metin için yapıldı.** PDF, Word ve TXT okur, 50 sayfadan uzun tezlerde de çalışır. Kaynakça, dipnot, tablo ve denklemleri ayırır.
- **Yalnız ne kadar değil, nerede olduğunu da gösterir.** Her paragrafa, o dil ve uzunluk için ölçülen hata payıyla birlikte bir hüküm verir. Art arda gelen ve AI’ye benzeyen paragrafları bölüm olarak işaretler.
- **Senin üslubuna göre ayarlanır.** ChatGPT’den önce yazdığın metinleri eklersin. Araç seni sık yanlış işaretliyorsa eşiğini yükseltir.
- **Yazışmaya yardım eder.** Dergiler için AI kullanım beyanı, kendi yazdığın metin işaretlenirse gönderebileceğin bir mektup hazırlar.

İlk incelemede 218 MB’lık model iner ve tarayıcıda saklanır.

> **Sonuç kanıt değildir.** Araç bazı insan yazılarını yanlış işaretler, bazı AI yazılarını kaçırır. Kimseye karşı tek dayanak olarak kullanma. Taslaklar, sürüm geçmişi ve yazarla görüşme daha çok şey söyler.

## Ne kadar güvenilir?

<!--TABLO-->
| | Türkçe | İngilizce | Almanca |
|---|---|---|---|
| Yanlış işaretlenen insan paragrafı, ChatGPT öncesinden tam makalelerde | %2,0 | %2,0 ve %0,5 | %2,6 |
| Aynısı, eşikler seçilirken hiç bakılmayan başka belgelerde | %2,6 | %8,3 ve %0,2 | %3,5 |
| Yanlış işaretlenen insan paragrafı, aracın hiç görmediği kaynakların ortalaması | %4,5 | %4,4 | %4,4 |
| Bulunan AI paragrafı, tanıdık türden metin | %92 | %94 | %93 |
| Bulunan AI paragrafı, hiç görülmemiş kaynak | %77 | %92 | %87 |
| Beşi art arda geldiğinde bulunan AI paragrafı, hiç görülmemiş kaynak (benzetim) | %89 | %96 | %93 |

İlk satır, baştan sona okunan ve hiçbiri eğitimde kullanılmayan 319 makalede ölçüldü: Türkçede 104 makale, İngilizcede 68 bilgisayar bilimi makalesi ile Türkiye'deki dergilerden 107 makale, Almancada 40 makale. 319 makalenin 9 tanesinde bütün bir bölüm yanlışlıkla işaretlendi. Eşikler seçilirken bu makalelere de bakıldı, bu yüzden ikinci satır daha sıkı bir sınav: Türkçede 150 belge, İngilizcede aracın hiç görmediği bir derlemeden 108 bilgisayar bilimi makalesi ile 148 dergi makalesi, Almancada 160 belge.

“Hiç görülmemiş”, bu proje için eğitilen iki katman için geçerli. Altındaki sinir ağının kendisi de bir AI dedektörü ve yapanlar hangi kaynaklarla eğittiklerini yazmıyor. Bu metinlerin bir kısmını tanıyor olabilir.

**Zayıf olduğu yerler**

- **Yeni Gemini modellerinin Türkçesi.** Eğitimde böyle metin olmadığında araç paragrafların %50 kadarını buluyor.
- **Tanımadığı modeller.** Eğitimde Claude metni olmadığında, Claude'un Türkçe akademik paragraflarının %44 kadarını buluyor. Yeni çıkan bir model de böyle davranabilir.
- **Akademik olmayan metin.** Amerikan üniversite başvuru yazılarının %47, Almanca taz gazetesinin %27, Türkçe Vikipedi paragraflarının %11 kadarını yanlış işaretliyor.
- **Anadili İngilizce olmayanların İngilizcesi.** TOEFL denemelerinin %13 kadarını yanlış işaretliyor.
- **AI'ye düzelttirilmiş insan yazısı.** Bu tür İngilizce metinlerin, derlemeye göre %22 ile %82 arası bütünüyle işaretleniyor. Kısmi işaretler de sayılınca derlemelerden birinde bu pay %96 oldu.
- **Kısa metinler.** Hüküm için en az 60 sözcüklük düz yazı gerekiyor. Daha kısa paragraflar komşularıyla birlikte okunuyor.
- **Tezler.** İncelenebiliyor, ama hata oranları bütün tezlerde değil makalelerde ölçüldü.

**GPTZero ve Pangram ile karşılaştırma.** İngilizcede insan yazarlar için o ikisi daha güvenli. Eylül 2026 tarihli açık bir karşılaştırmada 72 insan metninin hiçbirini işaretlemediler, bu araç 3 tanesini AI diye, 3 tanesini de kısmen işaretledi. Çoğu en yeni modellerden 152 AI metninde bu aracın işaretlediği pay %75 (kısmi işaretlerle %84), GPTZero'nunki %62 (%85), Pangram'ınki %44 (%82). Karşılaştırmayı başka bir dedektör şirketi hazırladı, [başka ölçümlerde](https://epoch.ai/data-insights/ai-text-detection-challenges) ikisi de daha yüksek çıkıyor. İkisi için Türkçe ya da Almanca akademik metinde bağımsız bir ölçüm bulunamadı, orada hangisinin daha iyi olduğu belli değil. Metin bir siteye yüklenmeyecekse ya da hükmün nereden çıktığını görmek istiyorsan bu aracı kullan.
<!--/TABLO-->

Bütün ölçümler, kötü çıkanlar da içinde olmak üzere, aracın “Ölçümler” sekmesindedir.

## Nasıl çalışıyor?

1. `extract.js` dosyayı paragraflara ayırır ve düz yazı olmayan yerleri çıkarır.
2. Çok dilli bir sinir ağı her paragrafı 1.536 sayıya çevirir. Bu ağ, tarayıcıya sığsın diye 18 katmana, üç dilin sözlüğüne ve 8 bitlik ağırlıklara indirilmiş [sloptotal/multilingual-fast-ai-detector](https://huggingface.co/sloptotal/multilingual-fast-ai-detector) modelidir.
3. Bu proje için eğitilen küçük bir katman o sayıları puana çevirir. İkinci bir katman aynı işi cümleler için yapar. <!--TABAN-->Türkçe ve Almancada farkı bu katman yaratıyor: aynı yanlış alarm oranıyla özgün ağ tek başına AI paragraflarının %47 ve %39 kadarını, bu katmanla %77 ve %89 kadarını buluyor. İngilizcede özgün ağ tek başına da en az bu kadar iyi (%99, katmanla %91), ama bu metinlerin bir kısmını daha önce görmüş olabilir.<!--/TABAN-->
4. Puan, o dil ve uzunluk için konan eşikle karşılaştırılır. Eşikler, aracın hiç görmediği kaynaklarda da insan yazısı akademik paragrafların ortalama %5’inden azı işaretlenecek biçimde kondu. Tek bir kaynakta oran daha kötü olabilir, tablo bunu gösteriyor.

Ekran kartı varsa hesap orada (WebGPU), yoksa işlemcide yapılır. Sayfa ilk metinden önce bildiği birkaç metni puanlar, sonuç tutmazsa hüküm vermez. 5.300 sözcüklük bir metin, ekran kartı olan bir masaüstünde yaklaşık 2 saniye, iki işlemci çekirdeğinde yaklaşık 40 saniye sürdü.

## Kendi bilgisayarında çalıştırmak

Sayfa durağan dosyalardan oluşur, herhangi bir web sunucusu yeter:

```bash
git clone https://github.com/YalinMertDurmaz/local-ai-detector.git
cd local-ai-detector
python3 -m http.server --directory docs 8000
```

Sonra <http://localhost:8000> adresini aç. `index.html` dosyasına çift tıklamak işe yaramaz, tarayıcılar gereken parçaları bu yolda engeller.

## Derlemek ve sınamak

```bash
npm install
npm run build    # docs/ klasörünü app/ içinden yeniden kurar, docs/model/ yerinde kalır
npm test         # dosya okuma ve arayüz testleri, Google Chrome ve qpdf gerekir
```

Testler Chrome’u `/usr/bin/google-chrome` yolunda arar, başka bir yol için `CHROME` değişkenini ayarla. İkisi de şimdiye kadar yalnız Linux’ta çalıştırıldı.

| Klasör | İçindekiler |
|---|---|
| `app/` | Sayfanın kaynak dosyaları |
| `docs/` | GitHub Pages’in sunduğu hazır sayfa, model `docs/model/` içinde |
| `train/` | Eğitim ve ölçüm betikleri, bkz. [train/README.md](train/README.md) (İngilizce) |
| `tests/` | Dosya okuma, arayüz ve gerçek model testleri |

## Lisans

Kod [MIT lisansıyla](LICENSE) açıktır. Modelin ve kütüphanelerin kendi lisansları [THIRD_PARTY.md](THIRD_PARTY.md) dosyasındadır. Eğitim metinleri depoda yoktur. [DATA.md](DATA.md) kaynakları listeler. Bir bölümü yalnız akademik ya da ticari olmayan kullanıma açıktır, eğitilen katmanları ticari bir üründe kullanacaksan bu önemlidir.

[Yalın Mert Durmaz](https://github.com/YalinMertDurmaz) tarafından yapıldı.
