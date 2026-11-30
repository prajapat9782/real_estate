// Mirrors the backend responses (see /docs on the API server).

int? _int(dynamic v) => v == null ? null : (v as num).toInt();
double _double(dynamic v) => (v as num).toDouble();
List<String> _strings(dynamic v) => (v as List? ?? const []).map((e) => e.toString()).toList();

class Paginated<T> {
  final List<T> items;
  final int total;
  final int page;
  final int totalPages;

  Paginated({required this.items, required this.total, required this.page, required this.totalPages});

  factory Paginated.fromJson(Map<String, dynamic> j, T Function(Map<String, dynamic>) item) => Paginated(
        items: (j['items'] as List).map((e) => item(e as Map<String, dynamic>)).toList(),
        total: _int(j['total'])!,
        page: _int(j['page'])!,
        totalPages: _int(j['totalPages'])!,
      );
}

class PropertyImage {
  final String id;
  final String url;
  final String thumbUrl;

  PropertyImage({required this.id, required this.url, required this.thumbUrl});

  factory PropertyImage.fromJson(Map<String, dynamic> j) =>
      PropertyImage(id: j['id'] as String, url: j['url'] as String, thumbUrl: j['thumbUrl'] as String);
}

class Property {
  final String id;
  final int listingNo;
  final String listingType;
  final String category;
  final String title;
  final String? description;
  final String city;
  final String locality;
  final String? address;
  final double lat;
  final double lng;
  final List<String> nearbyLandmarks;
  final int price;
  final String priceUnit;
  final int deposit;
  final int brokerage;
  final bool noBrokerage;
  final bool priceNegotiable;
  final int? bhk;
  final int? bathrooms;
  final int? areaSqft;
  final String? furnishing;
  final List<String> amenities;
  final String? availableFrom;
  final String genderPreference;
  final bool foodIncluded;
  final int? sharing;
  final int? totalBeds;
  final String? gateClosingTime;
  final int? lockInMonths;
  final int? noticePeriodDays;
  final List<String> tags;
  final List<String> requirements;
  final String? requirementsNote;
  final String postedAs;
  final bool sellerVerified;
  final List<PropertyImage> images;
  final bool? isSaved;
  final double? distanceKm;
  // Owner-only fields
  final String? status;
  final String? rejectionReason;
  final String? approvedAt;
  final int? viewsCount;
  final int? savesCount;
  final int? enquiriesCount;

  Property.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        listingNo = _int(j['listingNo'])!,
        listingType = j['listingType'] as String,
        category = j['category'] as String,
        title = j['title'] as String,
        description = j['description'] as String?,
        city = j['city'] as String,
        locality = j['locality'] as String,
        address = j['address'] as String?,
        lat = _double(j['lat']),
        lng = _double(j['lng']),
        nearbyLandmarks = _strings(j['nearbyLandmarks']),
        price = _int(j['price'])!,
        priceUnit = j['priceUnit'] as String,
        deposit = _int(j['deposit']) ?? 0,
        brokerage = _int(j['brokerage']) ?? 0,
        noBrokerage = j['noBrokerage'] as bool? ?? false,
        priceNegotiable = j['priceNegotiable'] as bool? ?? false,
        bhk = _int(j['bhk']),
        bathrooms = _int(j['bathrooms']),
        areaSqft = _int(j['areaSqft']),
        furnishing = j['furnishing'] as String?,
        amenities = _strings(j['amenities']),
        availableFrom = j['availableFrom'] as String?,
        genderPreference = j['genderPreference'] as String? ?? 'any',
        foodIncluded = j['foodIncluded'] as bool? ?? false,
        sharing = _int(j['sharing']),
        totalBeds = _int(j['totalBeds']),
        gateClosingTime = j['gateClosingTime'] as String?,
        lockInMonths = _int(j['lockInMonths']),
        noticePeriodDays = _int(j['noticePeriodDays']),
        tags = _strings(j['tags']),
        requirements = _strings(j['requirements']),
        requirementsNote = j['requirementsNote'] as String?,
        postedAs = j['postedAs'] as String,
        sellerVerified = j['sellerVerified'] as bool? ?? false,
        images = (j['images'] as List? ?? const [])
            .map((e) => PropertyImage.fromJson(e as Map<String, dynamic>))
            .toList(),
        isSaved = j['isSaved'] as bool?,
        distanceKm = j['distanceKm'] == null ? null : _double(j['distanceKm']),
        status = j['status'] as String?,
        rejectionReason = j['rejectionReason'] as String?,
        approvedAt = j['approvedAt'] as String?,
        viewsCount = _int(j['viewsCount']),
        savesCount = _int(j['savesCount']),
        enquiriesCount = _int(j['enquiriesCount']);
}

class Profile {
  final String id;
  final String phone;
  final String? name;
  final String? email;
  final List<String> roles;
  final bool isSeller;
  final bool isSellerVerified;

  Profile.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        phone = j['phone'] as String,
        name = j['name'] as String?,
        email = j['email'] as String?,
        roles = _strings(j['roles']),
        isSeller = j['isSeller'] as bool? ?? false,
        isSellerVerified = j['isSellerVerified'] as bool? ?? false;

  static const sellerRoles = ['owner', 'broker', 'pg_owner', 'builder'];
  List<String> get mySellerRoles => roles.where(sellerRoles.contains).toList();
}

class City {
  final String slug;
  final String name;
  final String nameHi;
  final double lat;
  final double lng;
  final List<String> localities;

  City.fromJson(Map<String, dynamic> j)
      : slug = j['slug'] as String,
        name = j['name'] as String,
        nameHi = j['nameHi'] as String,
        lat = _double(j['lat']),
        lng = _double(j['lng']),
        localities = _strings(j['localities']);
}

class PropertyStats {
  final int views;
  final int saves;
  final int enquiries;
  final List<({String day, int views})> last30Days;

  PropertyStats.fromJson(Map<String, dynamic> j)
      : views = _int(j['totals']['views'])!,
        saves = _int(j['totals']['saves'])!,
        enquiries = _int(j['totals']['enquiries'])!,
        last30Days = (j['last30Days'] as List)
            .map((e) => (day: e['day'] as String, views: _int(e['views'])!))
            .toList();
}

/// Search filters. Every field maps to a query parameter of GET /properties.
class SearchFilters {
  String listingType = 'rent';
  String? city;
  String? locality;
  String? q;
  Set<String> categories = {};
  int? minPrice;
  int? maxPrice;
  Set<int> bhk = {};
  String? furnishing;
  String? gender;
  bool foodIncluded = false;
  bool noBrokerage = false;
  bool ownerOnly = false;
  bool verifiedOnly = false;
  /// Name shown for the distance centre, e.g. "your coaching" or "you".
  String? nearLabel;
  double? lat;
  double? lng;
  double radiusKm = 5;
  String sort = 'newest';

  SearchFilters copy() => SearchFilters()
    ..listingType = listingType
    ..city = city
    ..locality = locality
    ..q = q
    ..categories = {...categories}
    ..minPrice = minPrice
    ..maxPrice = maxPrice
    ..bhk = {...bhk}
    ..furnishing = furnishing
    ..gender = gender
    ..foodIncluded = foodIncluded
    ..noBrokerage = noBrokerage
    ..ownerOnly = ownerOnly
    ..verifiedOnly = verifiedOnly
    ..nearLabel = nearLabel
    ..lat = lat
    ..lng = lng
    ..radiusKm = radiusKm
    ..sort = sort;

  int get activeCount => [
        categories.isNotEmpty,
        minPrice != null || maxPrice != null,
        bhk.isNotEmpty,
        furnishing != null,
        gender != null,
        foodIncluded,
        noBrokerage,
        ownerOnly,
        verifiedOnly,
        lat != null,
      ].where((x) => x).length;

  Map<String, dynamic> toQuery(int page) => {
        'page': page,
        'limit': 20,
        'listingType': listingType,
        if (city != null) 'city': city,
        if (locality != null) 'locality': locality,
        if (q != null && q!.isNotEmpty) 'q': q,
        if (categories.isNotEmpty) 'categories': categories.join(','),
        if (minPrice != null) 'minPrice': minPrice,
        if (maxPrice != null) 'maxPrice': maxPrice,
        if (bhk.isNotEmpty) 'bhk': bhk.join(','),
        if (furnishing != null) 'furnishing': furnishing,
        if (gender != null) 'gender': gender,
        if (foodIncluded) 'foodIncluded': true,
        if (noBrokerage) 'noBrokerage': true,
        if (ownerOnly) 'ownerOnly': true,
        if (verifiedOnly) 'verifiedOnly': true,
        if (lat != null && lng != null) ...{'lat': lat, 'lng': lng, 'radiusKm': radiusKm},
        'sort': (sort == 'distance' && lat == null) ? 'newest' : sort,
      };

  /// Params for a saved search alert (same names as the website URL).
  Map<String, String> toAlertParams() => {
        for (final e in toQuery(1).entries)
          if (!['page', 'limit', 'sort'].contains(e.key)) e.key: '${e.value}',
        'near': ?nearLabel,
      };

  static SearchFilters fromParams(Map<String, String> p) => SearchFilters()
    ..listingType = p['listingType'] ?? 'rent'
    ..city = p['city']
    ..q = p['q']
    ..categories = (p['categories'] ?? '').split(',').where((x) => x.isNotEmpty).toSet()
    ..maxPrice = int.tryParse(p['maxPrice'] ?? '')
    ..gender = p['gender']
    ..foodIncluded = p['foodIncluded'] == 'true'
    ..noBrokerage = p['noBrokerage'] == 'true'
    ..lat = double.tryParse(p['lat'] ?? '')
    ..lng = double.tryParse(p['lng'] ?? '')
    ..radiusKm = double.tryParse(p['radiusKm'] ?? '') ?? 5
    ..nearLabel = p['near'];

  /// Home's Rent / PG / Buy switch.
  String get mode => listingType == 'sale' ? 'buy' : (categories.length == 2 && categories.containsAll({'pg', 'hostel'}) ? 'pg' : 'rent');

  SearchFilters withMode(String m) {
    final f = copy();
    if (m == 'buy') {
      f.listingType = 'sale';
      f.categories = {};
    } else if (m == 'pg') {
      f.listingType = 'rent';
      f.categories = {'pg', 'hostel'};
    } else {
      f.listingType = 'rent';
      f.categories = {};
    }
    return f;
  }
}

class Enquiry {
  final String id;
  final String status; // new | contacted | visit_scheduled | closed
  final String channel;
  final String? message;
  final DateTime createdAt;
  final String? propertyId;
  final int? listingNo;
  final String? propertyTitle;
  final String? locality;

  Enquiry.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        status = j['status'] as String,
        channel = j['channel'] as String,
        message = j['message'] as String?,
        createdAt = DateTime.parse(j['createdAt'] as String),
        propertyId = (j['property'] as Map?)?['id'] as String?,
        listingNo = _int((j['property'] as Map?)?['listingNo']),
        propertyTitle = (j['property'] as Map?)?['title'] as String?,
        locality = (j['property'] as Map?)?['locality'] as String?;

  /// 1 = asked, 2 = support called, 3 = visit fixed (or closed)
  int get stage => switch (status) {
        'contacted' => 2,
        'visit_scheduled' || 'closed' => 3,
        _ => 1,
      };
}

class AppNotification {
  final String id;
  final String type;
  final String title;
  final String body;
  final Map<String, dynamic> data;
  final bool read;
  final DateTime createdAt;

  AppNotification.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        type = j['type'] as String,
        title = j['title'] as String,
        body = j['body'] as String,
        data = (j['data'] as Map?)?.cast<String, dynamic>() ?? const {},
        read = j['read'] as bool? ?? false,
        createdAt = DateTime.parse(j['createdAt'] as String);
}

class SupportInfo {
  final String phone;
  final String whatsapp;
  SupportInfo.fromJson(Map<String, dynamic> j)
      : phone = j['phone'] as String? ?? '',
        whatsapp = j['whatsapp'] as String? ?? '';
}

/// Search box autocomplete row.
class Suggestion {
  final String text;
  final String kind; // locality | landmark | popular | tag
  Suggestion.fromJson(Map<String, dynamic> j)
      : text = j['text'] as String,
        kind = j['kind'] as String;
}

/// "Tell me when a place like this is listed."
class SearchAlert {
  final String id;
  final String label;
  final Map<String, String> params;
  final DateTime createdAt;
  final DateTime? lastNotifiedAt;
  SearchAlert.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        label = j['label'] as String,
        params = (j['params'] as Map).map((k, v) => MapEntry(k.toString(), v.toString())),
        createdAt = DateTime.parse(j['createdAt'] as String),
        lastNotifiedAt = j['lastNotifiedAt'] == null ? null : DateTime.parse(j['lastNotifiedAt'] as String);
}
