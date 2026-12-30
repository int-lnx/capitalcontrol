export interface RevisionNote {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export const REVISION_HISTORY: RevisionNote[] = [
  {
    version: '2.19',
    date: 'Aralık 2026',
    title: 'Günü Gelen Onaylarda Erteleme ve 3 Seçenekli Onay Tarihi',
    highlights: [
      'Günü gelen harcama onaylarına "Ertele" butonu eklendi; ertelenen kayıtlar o gün tekrar sorulmaz, ertesi gün otomatik yeniden belirir ve ilgili ayın listesinin en sonunda "Ertelenen Onaylar" altında görüntülenir.',
      'Onayla butonuna basıldığında "Kendi Gününe Yaz", "Bugüne Yaz (Kabul Edilen Gün)" ve "Başka Güne Yaz" seçeneklerini sunan onay tarih seçim penceresi eklendi.'
    ],
  },
  {
    version: '2.18',
    date: 'Aralık 2026',
    title: 'Tekrar Eden Harcama Onaylarının Buluta (Firestore) Kaydedilmesi',
    highlights: [
      'Tekrar eden harcama kontrolünde "Sorun Yok" olarak onaylanan grupların artık sadece tarayıcıda değil Firestore bulut veritabanında da saklanması sağlandı; gir-çık yapıldığında veya farklı cihazda tekrar sorulmaz.'
    ],
  },
  {
    version: '2.17',
    date: 'Aralık 2026',
    title: 'Olabilirdi (İdeal Tutar) ve Fark Bazlı Tasarruf Analizi',
    highlights: [
      'Harcama ve ayrım girişlerine opsiyonel "🎯 Olabilirdi" (ideal tutar) özelliği eklendi.',
      'Temel / Fizyolojik / Makul harcamalarda girilen Olabilirdi tutarıyla oluşan fark Kaçan Fırsatlar toplamına eklenir.',
      'İsraf / Kaçınılabilir harcamalarda Olabilirdi tutarı girildiyse tamamı yerine sadece aradaki fark zarar/tasarruf potansiyeli olarak hesaplanır.'
    ],
  },
  {
    version: '2.16',
    date: 'Aralık 2026',
    title: 'Gelecek Ödemelerde Ay İçi Tasarruf Sınıflandırması ve Tekrar Eden Harcama Uyarısı',
    highlights: [
      'Gelecek Ödemeler ekranında her ayın içinde harcamaların Tasarruf / İhtiyaç tipine göre açılır/kapanır menüler halinde gruplanması sağlandı.',
      'Kayıtlar sekmesine aynı gün ve tutardaki olası tekrar eden (mükerrer) harcamalar için uyarı bandı, kart rozeti ve tek tıkla silme/yoksayma özellikli Hızlı Kontrol penceresi eklendi.'
    ],
  },
  {
    version: '2.15',
    date: 'Aralık 2026',
    title: 'Tarih Başlığından Hızlı Kayıt ve Varsayılan #etiketsiz Etiketi',
    highlights: [
      'Kayıtlar sekmesinde gün başlığındaki tarihe tıklandığında o tarih seçili olarak Yeni Harcama penceresinin açılması sağlandı.',
      'Etiket girilmeden kaydedilen tüm harcamaların (ve geçmiş etiketsiz kayıtların) otomatik olarak #etiketsiz etiketi altında toplanması sağlandı; yeni bir etiket eklendiğinde #etiketsiz otomatik kalkar.'
    ],
  },
  {
    version: '2.14',
    date: 'Aralık 2026',
    title: 'Tekrarlı Harcama Silme Hatası Düzeltildi',
    highlights: [
      'Tekrarlı (özellikle sınırsız tekrarlanan) harcamalar silindikten sonra sayfa yenilendiğinde veya gir-çık yapıldığında geri gelmesine yol açan seri/bayrak eşleştirme hatası giderildi.',
      'Hem tekli silme hem de toplu silme işlemlerinde kalan serideki sınırsız tekrar bayrağının güvenli şekilde kapatılması sağlandı.'
    ],
  },
  {
    version: '2.13',
    date: 'Aralık 2026',
    title: 'Pasif Ayrım Satırı, Dikey Ana Form ve Klavye Üstü Operatör Çubuğu',
    highlights: [
      'Ana harcama alanı dikey 3 satıra (Başlık+Not, Tutar, Tarih+Günler) ayrıldı.',
      'Ayrım listesinin en altına her zaman duran pasif "+ Yeni ayrım ekle" satırı eklendi; tıklandığında aktif satıra dönüşüp altına yeni pasif satır açılır.',
      'Ayrım satırlarının altına tasarruf seviyesi, limit ve #etiket minik rozetleri eklendi.',
      'Operatör ve formülasyon tuşları (+, -, ×, ÷, (, ), =) sadece bir tutar kutusuna (ana tutar veya ayrım tutarı) odaklanıldığında klavyenin hemen üstünde belirecek şekilde dinamikleştirildi.',
      'Ayrılmış satırların kendi içinden tekrar bölünmesi (iç içe ayırma) kaldırıldı.'
    ],
  },
  {
    version: '2.12',
    date: 'Aralık 2026',
    title: 'Kompakt Harcama Formu, Sade Ayrım Satırları ve Etiket Odaklı Yapı',
    highlights: [
      'Harcama formunda Başlık + Not ikonu (pop-up) : Tutar tek satıra, Tarih ve hızlı gün butonları tek satıra alındı.',
      'Ayrım satırları ikonsuz, sade (Başlık: Tutar) ve tasarruf seviyesine göre renkli (örn. İsraf kırmızı) hale getirildi; basılı tutunca/sağ tıklayınca Kes-Ayır ve Sil aksiyonları açılır.',
      'Fırsat log türünde Tasarruf / İhtiyaç Seviyesi alanı gizlendi.',
      'Kategori özelliği uygulamadan kaldırılarak tamamen Etiket odaklı yapıya geçildi.'
    ],
  },
  {
    version: '2.11',
    date: 'Aralık 2026',
    title: 'Yenilenmiş Satır Bazlı Harcama Ayırma ve Pop-up Atama',
    highlights: [
      'Harcama ayırma (Split) akışı satır bazlı yapıya geçirildi: "Ayır" butonuna basıldığında anında 1. Ayrım ve Kalan satırları oluşur.',
      'Toplam tutar ile Kalan satırı arasında çift yönlü anlık senkronizasyon ve tutar aşım uyarısı eklendi.',
      'Hem Kalan hem de diğer ayrım satırlarının doğrudan kendi altından tekrar bölünebilmesi (ana toplamı bozmadan) sağlandı.',
      'Her ayrım satırı için kategori, tasarruf seviyesi, bütçe limiti ve etiket atamalarının yapılabildiği bağımsız pop-up pencere eklendi.'
    ],
  },
  {
    version: '2.10',
    date: 'Aralık 2026',
    title: 'Limitler Sekmesine Dönem Seçici Eklendi',
    highlights: [
      'Hesaplar -> Limitler & Bütçeler ekranına Durum sekmesindekiyle aynı tasarıma sahip dönem seçici (Ay, Yıl, Tüm Dönemler) eklendi.',
      'Seçilen döneme göre her limit kartının harcama tutarı, kullanım yüzdesi ve kalan/aşılan bütçe bilgisi dinamik olarak hesaplanacak şekilde güncellendi.'
    ],
  },
  {
    version: '2.09',
    date: 'Kasım 2026',
    title: 'Revizyon Notları Penceresi Hizalama Düzeltmesi',
    highlights: [
      'Revizyon Notları penceresinin üst bar (Header) içinde sıkışıp ekranın üstünden taşmasına yol açan konumlandırma hatası (React Portal ile) giderildi.',
      'Masaüstü ve mobil ekranlarda tam ortalanmış ve kaydırılabilir (scrollable) görünüm sağlandı.'
    ],
  },
  {
    version: '2.08',
    date: 'Kasım 2026',
    title: 'Log Girişinde Formülasyon ve Mobil Hızlı İşlem Çubuğu',
    highlights: [
      'Harcama ve ayrım tutarı girişlerinde matematiksel formül hesaplama desteği eklendi (örn: =100+200 veya 150*2-50 yazıldığında otomatik olarak sonucu hesaplar).',
      'Mobil sayısal klavye ile kolay formül yazabilmek için tutar alanlarının altına hızlı işlem tuşları (+, -, ×, ÷, (, ), =) eklendi.',
      'Formül yazılırken anlık sonuç önizlemesi ve tek dokunuşla sonucu tutara dönüştürme özelliği eklendi.'
    ],
  },
  {
    version: '2.07',
    date: 'Kasım 2026',
    title: 'Sürüm & Revizyon Notları Ekranı',
    highlights: [
      'Başlıktaki rev. numarasına tıklandığında açılan güncel ve geçmiş revizyon notları pop-up penceresi eklendi.',
      'Sürüm geçmişi özetleri ve tarihleri listelendi.'
    ],
  },
  {
    version: '2.06',
    date: 'Kasım 2026',
    title: 'Tasarruf Filtresi ve Etiket Arama Çubuğu',
    highlights: [
      'Durum sekmesinde "Toplam Tasarruf Edilebilir" kutusuna tıklanarak İsraf + Kaçınılabilir + Fırsat kayıtlarını filtreleme özelliği eklendi.',
      'Etiket Dağılımı sekmesine anlık etiket arama çubuğu ve hızlı bağlama/yönetim paneli entegre edildi.'
    ],
  },
  {
    version: '2.05',
    date: 'Kasım 2026',
    title: 'Toplu İşlem Modülü ve Masraf Ayrım Kopyalama',
    highlights: [
      'Log kayıtlarında çoklu seçim yapıldığında altta beliren Floating İşlem Çubuğu (Sil, Düzenle, İptal, Tümünü Seç) eklendi.',
      'Toplu Düzenleme Pop-up ekranı ile seçili kayıtlara kategori, etiket, limit, tasarruf seviyesi, hesap ve tarih atama desteği.',
      'Harcama ayrımında (Split Mode) mevcut kategori, limit ve etiket bilgilerinin yeni ayrıma bağımsız olarak kopyalanması sağlandı.'
    ],
  },
  {
    version: '2.04',
    date: 'Kasım 2026',
    title: 'Kaçan Fırsat Log Çeşidi',
    highlights: [
      'Yeni "Fırsat" log türü eklendi (bakiyeden para düşmeyen, kaçırılan tasarruf farkı kaydı).',
      'Durum -> Tasarruf Analizinde "Kaçan Fırsatlar" ayrı satırda ve toplam tasarruf edilebilir tutara dahil edildi.'
    ],
  },
  {
    version: '2.03',
    date: 'Kasım 2026',
    title: 'Limit Yenilenme Tarihleri ve Aşım Kayıtları',
    highlights: [
      'Bütçe limitlerine haftalık, aylık veya özel periyotlu otomatik sıfırlanma/yenilenme tarihleri eklendi.',
      'Limit geçmişi ve dönem aşım kayıtları takip modülü eklendi.'
    ],
  },
  {
    version: '2.02',
    date: 'Kasım 2026',
    title: 'Teorik Harcama ve Gelecek Projeksiyonu',
    highlights: [
      'Sınırsız tekrarlanan harcamaların gelecek ödemeler takviminde projeksiyon olarak listelenmesi.',
      'Varsayımsal giderler için "Teorik Harcama" türü ve Durum sekmesinde gelecek dönem grafiksel görünümü eklendi.'
    ],
  },
  {
    version: '2.01',
    date: 'Kasım 2026',
    title: 'Etiket Ağacı ve Akordiyon Görünümü',
    highlights: [
      'Etiket bağlama ve hiyerarşik ağaç önizleme penceresi.',
      'Etiket girişinde anlık öneri ve tamamlama sistemi.',
      'Durum sekmesinde seçilen dönemin üst sekmeler arasında kalıcı hale getirilmesi.',
      'Gelecek Ödemeler ekranında aylık akordiyon (açılır/kapanır) tasarımı.'
    ],
  },
  {
    version: '2.00',
    date: 'Kasım 2026',
    title: 'Tekrarlı Ödeme Sınırlandırması ve Revizyon Standardı',
    highlights: [
      '28 çeken aylarda tekrarlı harcamaların ayın son gününü aşmayacak şekilde sınırlandırılması.',
      'Revizyon numaralandırma standardı başlatıldı.'
    ],
  },
  {
    version: '1.40',
    date: 'Ekim 2026',
    title: 'Bağlı Etiket Altyapısı',
    highlights: [
      'Üst ve alt etiket ilişkisi (parent-child) mimarisi.',
      'Pasta grafiği altında etiket kartlarına uzun basıldığında yönetim aksiyonları menüsü.'
    ],
  },
  {
    version: '1.30',
    date: 'Ekim 2026',
    title: 'Harcama Ayırma (Split Mode)',
    highlights: [
      'Tek bir harcamayı birden fazla kategori ve etikete parçalayabilme desteği.',
      'Ayrım sekmeleri ve otomatik tutar dengeleme.'
    ],
  },
  {
    version: '1.20',
    date: 'Ekim 2026',
    title: 'Tasarruf ve İhtiyaç Seviyesi Analizi',
    highlights: [
      'Harcamaların Fizyolojik, Temel, Makul, Kaçınılabilir ve İsraf seviyelerine ayrılması.',
      'Tasarruf potansiyeli göstergesi ve gereklilik pasta grafiği.'
    ],
  },
  {
    version: '1.10',
    date: 'Ekim 2026',
    title: 'Onay Mekanizması ve Hesap Entegrasyonu',
    highlights: [
      'Taksitli ve tekrarlı harcamalar için günü gelince onay mekanizması.',
      'Hesap/kart bakiyeleri ve limit aşım bildirimleri.'
    ],
  },
  {
    version: '1.00',
    date: 'Ekim 2026',
    title: 'İlk Kararlı Sürüm',
    highlights: [
      'Kayıtlar (Zaman Çizelgesi & Takvim), Kategori Yönetimi ve Firebase Firestore bulut senkronizasyonu.'
    ],
  },
];

