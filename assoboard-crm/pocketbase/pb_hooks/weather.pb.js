/// <reference path="../pb_data/types.d.ts" />

// Local weather, located automatically from the association's internet connection.
// Every minute: refresh if the stored weather is older than 15 minutes.
cronAdd('weather', '* * * * *', () => {
  const REFRESH_MS = 15 * 60 * 1000
  const GEO_TTL_MS = 24 * 3600 * 1000
  const RECORD_ID = 'weathercurrent1'

  let record = null
  try {
    record = $app.findRecordById('weather', RECORD_ID)
    const updated = new Date(record.getString('updated').replace(' ', 'T')).getTime()
    if (Date.now() - updated < REFRESH_MS && !record.getString('error')) return
  } catch (e) {
    record = new Record($app.findCollectionByNameOrId('weather'))
    record.set('id', RECORD_ID)
  }

  // 1. Where is the box? IP geolocation, cached for a day (the store keeps JSON text).
  let geo = null
  const cached = $app.store().get('weather:geo')
  if (cached) {
    const c = JSON.parse(cached)
    if (Date.now() - c.at < GEO_TTL_MS) geo = c.geo
  }
  if (!geo) {
    // ip-api.com gives French city names; ipwho.is (HTTPS) is the fallback.
    try {
      const r = $http.send({ url: 'http://ip-api.com/json/?lang=fr&fields=status,city,lat,lon', timeout: 10 })
      if (r.statusCode === 200 && r.json && r.json.status === 'success') geo = { city: r.json.city, lat: r.json.lat, lon: r.json.lon }
    } catch (e) { /* try the fallback */ }
    if (!geo) {
      try {
        const r = $http.send({ url: 'https://ipwho.is/?fields=success,city,latitude,longitude', timeout: 10 })
        if (r.statusCode === 200 && r.json && r.json.success) geo = { city: r.json.city, lat: r.json.latitude, lon: r.json.longitude }
      } catch (e) { /* reported below */ }
    }
    if (geo) $app.store().set('weather:geo', JSON.stringify({ geo, at: Date.now() }))
  }

  if (!geo) {
    record.set('error', 'Localisation impossible')
    $app.save(record)
    return
  }

  // 2. Weather for that place (Open-Meteo: free, no key).
  const url = 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${geo.lat}&longitude=${geo.lon}`
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,is_day'
    + '&hourly=temperature_2m,weather_code,precipitation_probability&forecast_hours=6'
    + '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&forecast_days=1'
    + '&timezone=auto'
  try {
    const r = $http.send({ url, timeout: 15 })
    if (r.statusCode !== 200) throw new Error(`HTTP ${r.statusCode}`)
    record.set('city', geo.city)
    record.set('latitude', geo.lat)
    record.set('longitude', geo.lon)
    record.set('data', r.json)
    record.set('error', '')
  } catch (e) {
    record.set('error', 'Météo indisponible')
  }
  $app.save(record)
})
