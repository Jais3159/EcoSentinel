const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'ecosentinel.db');

async function seed() {
  const SQL = await initSqlJs();
  const db = new SQL.Database();

  console.log('🌍 EcoSentinel Database Seeder');
  console.log('==============================\n');

  // ──────────────────────────────────────
  // 1. Create Tables
  // ──────────────────────────────────────
  console.log('📋 Creating tables...');

  db.run(`
    CREATE TABLE IF NOT EXISTS pollution_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      city TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      aqi INTEGER NOT NULL,
      pm25 REAL NOT NULL,
      pm10 REAL NOT NULL,
      no2 REAL NOT NULL,
      so2 REAL NOT NULL,
      o3 REAL NOT NULL,
      co REAL NOT NULL,
      temperature REAL,
      humidity REAL,
      wind_speed REAL,
      recorded_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS water_stations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      water_body TEXT NOT NULL,
      type TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      status TEXT DEFAULT 'active'
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS water_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      station_id INTEGER NOT NULL,
      ph REAL NOT NULL,
      turbidity REAL NOT NULL,
      dissolved_oxygen REAL NOT NULL,
      conductivity REAL NOT NULL,
      temperature REAL NOT NULL,
      tds REAL NOT NULL,
      wqi REAL NOT NULL,
      recorded_at TEXT NOT NULL,
      FOREIGN KEY (station_id) REFERENCES water_stations(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS species (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      scientific_name TEXT NOT NULL,
      type TEXT NOT NULL,
      conservation_status TEXT NOT NULL,
      population_estimate INTEGER,
      habitat TEXT NOT NULL,
      description TEXT,
      image_emoji TEXT DEFAULT '🦁'
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS wildlife_sightings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      species_id INTEGER NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      count INTEGER DEFAULT 1,
      observer TEXT,
      notes TEXT,
      recorded_at TEXT NOT NULL,
      FOREIGN KEY (species_id) REFERENCES species(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      severity TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      source TEXT,
      is_read INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS weather_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      city TEXT NOT NULL,
      temp REAL NOT NULL,
      feels_like REAL NOT NULL,
      humidity REAL NOT NULL,
      pressure REAL NOT NULL,
      wind_speed REAL NOT NULL,
      wind_deg REAL NOT NULL,
      description TEXT NOT NULL,
      recorded_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS disasters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      location_name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      severity TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      reporter_name TEXT DEFAULT 'National Authority',
      recorded_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS prediction_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_name TEXT NOT NULL,
      target_item TEXT NOT NULL,
      predicted_value TEXT NOT NULL,
      actual_status TEXT NOT NULL,
      confidence REAL NOT NULL,
      recorded_at TEXT NOT NULL
    )
  `);

  db.run('CREATE INDEX IF NOT EXISTS idx_pollution_city ON pollution_readings(city)');
  db.run('CREATE INDEX IF NOT EXISTS idx_pollution_date ON pollution_readings(recorded_at)');
  db.run('CREATE INDEX IF NOT EXISTS idx_water_station ON water_readings(station_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_water_date ON water_readings(recorded_at)');
  db.run('CREATE INDEX IF NOT EXISTS idx_sightings_species ON wildlife_sightings(species_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_sightings_date ON wildlife_sightings(recorded_at)');
  db.run('CREATE INDEX IF NOT EXISTS idx_alerts_type ON alerts(type)');
  db.run('CREATE INDEX IF NOT EXISTS idx_weather_city ON weather_readings(city)');
  db.run('CREATE INDEX IF NOT EXISTS idx_weather_date ON weather_readings(recorded_at)');
  db.run('CREATE INDEX IF NOT EXISTS idx_disasters_status ON disasters(status)');
  db.run('CREATE INDEX IF NOT EXISTS idx_feedback_module ON prediction_feedback(module_name)');

  console.log('  ✅ Tables created\n');

  // ──────────────────────────────────────
  // 2. Seed Cities & Pollution Data
  // ──────────────────────────────────────
  console.log('🏭 Seeding pollution data...');

  const cities = [
    { name: 'New Delhi', lat: 28.6139, lng: 77.2090, baseAqi: 180 },
    { name: 'Mumbai', lat: 19.0760, lng: 72.8777, baseAqi: 120 },
    { name: 'Bangalore', lat: 12.9716, lng: 77.5946, baseAqi: 85 },
    { name: 'Chennai', lat: 13.0827, lng: 80.2707, baseAqi: 95 },
    { name: 'Kolkata', lat: 22.5726, lng: 88.3639, baseAqi: 140 },
    { name: 'Hyderabad', lat: 17.3850, lng: 78.4867, baseAqi: 90 },
    { name: 'Pune', lat: 18.5204, lng: 73.8567, baseAqi: 75 },
    { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714, baseAqi: 110 },
  ];

  const now = new Date();
  const pollutionStmt = db.prepare(
    'INSERT INTO pollution_readings (city, latitude, longitude, aqi, pm25, pm10, no2, so2, o3, co, temperature, humidity, wind_speed, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );

  db.run('BEGIN TRANSACTION');
  for (const city of cities) {
    for (let day = 30; day >= 0; day--) {
      for (let hour = 0; hour < 24; hour += 3) {
        const date = new Date(now);
        date.setDate(date.getDate() - day);
        date.setHours(hour, 0, 0, 0);

        const rushHourFactor = (hour >= 7 && hour <= 10) || (hour >= 16 && hour <= 19) ? 1.4 : 0.85;
        const seasonalFactor = 1 + 0.2 * Math.sin((day / 30) * Math.PI);
        const noise = 0.8 + Math.random() * 0.4;

        const aqi = Math.round(city.baseAqi * rushHourFactor * seasonalFactor * noise);
        const pm25 = +(aqi * 0.35 * (0.9 + Math.random() * 0.2)).toFixed(1);
        const pm10 = +(aqi * 0.55 * (0.9 + Math.random() * 0.2)).toFixed(1);
        const no2 = +(20 + Math.random() * 40 * (aqi / 150)).toFixed(1);
        const so2 = +(5 + Math.random() * 20 * (aqi / 150)).toFixed(1);
        const o3 = +(30 + Math.random() * 50 * (hour >= 10 && hour <= 16 ? 1.5 : 0.7)).toFixed(1);
        const co = +(0.5 + Math.random() * 2 * (aqi / 150)).toFixed(2);
        const temp = +(25 + 10 * Math.sin((hour / 24) * Math.PI) + (Math.random() * 4 - 2)).toFixed(1);
        const humidity = +(50 + 20 * Math.cos((hour / 24) * Math.PI) + (Math.random() * 10 - 5)).toFixed(1);
        const windSpeed = +(2 + Math.random() * 8).toFixed(1);

        pollutionStmt.bind([city.name, city.lat, city.lng, aqi, pm25, pm10, no2, so2, o3, co, temp, humidity, windSpeed, date.toISOString()]);
        pollutionStmt.step();
        pollutionStmt.reset();
      }
    }
  }
  db.run('COMMIT');
  pollutionStmt.free();
  console.log(`  ✅ ${cities.length} cities × 31 days × 8 readings/day\n`);

  // ──────────────────────────────────────
  // 3. Seed Water Stations & Readings
  // ──────────────────────────────────────
  console.log('💧 Seeding water quality data...');

  const stations = [
    { name: 'Yamuna Ghat Station', body: 'Yamuna River', type: 'river', lat: 28.6330, lng: 77.2195 },
    { name: 'Ganges Varanasi', body: 'Ganges River', type: 'river', lat: 25.3176, lng: 82.9739 },
    { name: 'Dal Lake Monitor', body: 'Dal Lake', type: 'lake', lat: 34.1150, lng: 74.8500 },
    { name: 'Chilika Lagoon', body: 'Chilika Lake', type: 'lagoon', lat: 19.7200, lng: 85.3200 },
    { name: 'Hussain Sagar', body: 'Hussain Sagar Lake', type: 'lake', lat: 17.4239, lng: 78.4738 },
    { name: 'Powai Lake Unit', body: 'Powai Lake', type: 'lake', lat: 19.1273, lng: 72.9050 },
    { name: 'Kaveri Delta', body: 'Kaveri River', type: 'river', lat: 10.9300, lng: 79.8400 },
    { name: 'Vembanad Monitor', body: 'Vembanad Lake', type: 'lake', lat: 9.5900, lng: 76.3900 },
    { name: 'Brahmaputra Guwahati', body: 'Brahmaputra River', type: 'river', lat: 26.1445, lng: 91.7362 },
    { name: 'Loktak Lake Station', body: 'Loktak Lake', type: 'lake', lat: 24.5500, lng: 93.8000 },
  ];

  const stationStmt = db.prepare('INSERT INTO water_stations (name, water_body, type, latitude, longitude) VALUES (?, ?, ?, ?, ?)');
  const waterStmt = db.prepare('INSERT INTO water_readings (station_id, ph, turbidity, dissolved_oxygen, conductivity, temperature, tds, wqi, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');

  db.run('BEGIN TRANSACTION');
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    stationStmt.bind([s.name, s.body, s.type, s.lat, s.lng]);
    stationStmt.step();
    stationStmt.reset();
    const stationId = i + 1;

    const basePh = s.type === 'river' ? 7.2 : 7.8;
    const baseTurbidity = s.type === 'river' ? 25 : 12;
    const baseDO = s.type === 'river' ? 6.5 : 5.8;

    for (let day = 30; day >= 0; day--) {
      for (let hour = 0; hour < 24; hour += 6) {
        const date = new Date(now);
        date.setDate(date.getDate() - day);
        date.setHours(hour, 0, 0, 0);

        const seasonalShift = 0.3 * Math.sin((day / 30) * Math.PI * 2);
        const noise = () => (Math.random() - 0.5) * 0.4;

        const ph = +(basePh + seasonalShift + noise()).toFixed(2);
        const turbidity = +(baseTurbidity + 5 * seasonalShift + Math.random() * 8).toFixed(1);
        const dissolvedOxygen = +(baseDO + 1.5 * Math.cos((day / 30) * Math.PI) + noise()).toFixed(2);
        const conductivity = +(200 + Math.random() * 300 + 50 * seasonalShift).toFixed(1);
        const temperature = +(22 + 6 * Math.sin((hour / 24) * Math.PI) + noise() * 3).toFixed(1);
        const tds = +(conductivity * 0.65 + Math.random() * 20).toFixed(1);

        const phScore = Math.max(0, 100 - Math.abs(ph - 7.0) * 20);
        const turbScore = Math.max(0, 100 - turbidity * 2);
        const doScore = Math.min(100, dissolvedOxygen * 12);
        const wqi = +((phScore * 0.3 + turbScore * 0.3 + doScore * 0.4)).toFixed(1);

        waterStmt.bind([stationId, ph, turbidity, dissolvedOxygen, conductivity, temperature, tds, wqi, date.toISOString()]);
        waterStmt.step();
        waterStmt.reset();
      }
    }
  }
  db.run('COMMIT');
  stationStmt.free();
  waterStmt.free();
  console.log(`  ✅ ${stations.length} stations × 31 days × 4 readings/day\n`);

  // ──────────────────────────────────────
  // 4. Seed Species & Wildlife Sightings
  // ──────────────────────────────────────
  console.log('🦁 Seeding wildlife data...');

  const speciesList = [
    { name: 'Bengal Tiger', sci: 'Panthera tigris tigris', type: 'mammal', status: 'Endangered', pop: 3500, habitat: 'Tropical Forest', emoji: '🐅', desc: 'The largest living cat species, native to the Indian subcontinent.' },
    { name: 'Indian Elephant', sci: 'Elephas maximus indicus', type: 'mammal', status: 'Endangered', pop: 27000, habitat: 'Forest & Grassland', emoji: '🐘', desc: 'A subspecies of the Asian elephant.' },
    { name: 'Snow Leopard', sci: 'Panthera uncia', type: 'mammal', status: 'Vulnerable', pop: 4500, habitat: 'Alpine & Subalpine', emoji: '🐆', desc: 'A large cat native to the mountain ranges of Central and South Asia.' },
    { name: 'Indian Peafowl', sci: 'Pavo cristatus', type: 'bird', status: 'Least Concern', pop: 100000, habitat: 'Forest & Open Areas', emoji: '🦚', desc: 'The national bird of India.' },
    { name: 'Great Indian Bustard', sci: 'Ardeotis nigriceps', type: 'bird', status: 'Critically Endangered', pop: 150, habitat: 'Arid Grassland', emoji: '🦅', desc: 'One of the heaviest flying birds, critically endangered.' },
    { name: 'Indian Rhinoceros', sci: 'Rhinoceros unicornis', type: 'mammal', status: 'Vulnerable', pop: 4000, habitat: 'Floodplain Grassland', emoji: '🦏', desc: 'Also known as the greater one-horned rhinoceros.' },
    { name: 'Ganges River Dolphin', sci: 'Platanista gangetica', type: 'marine', status: 'Endangered', pop: 3500, habitat: 'Freshwater Rivers', emoji: '🐬', desc: 'A freshwater dolphin found in the Ganges–Brahmaputra river system.' },
    { name: 'King Cobra', sci: 'Ophiophagus hannah', type: 'reptile', status: 'Vulnerable', pop: 10000, habitat: 'Tropical Forest', emoji: '🐍', desc: 'The world\'s longest venomous snake.' },
    { name: 'Indian Star Tortoise', sci: 'Geochelone elegans', type: 'reptile', status: 'Vulnerable', pop: 50000, habitat: 'Scrubland & Forest', emoji: '🐢', desc: 'Known for the star-like pattern on its shell.' },
    { name: 'Red Panda', sci: 'Ailurus fulgens', type: 'mammal', status: 'Endangered', pop: 10000, habitat: 'Temperate Forest', emoji: '🦊', desc: 'A small mammal native to the eastern Himalayas.' },
    { name: 'Asiatic Lion', sci: 'Panthera leo persica', type: 'mammal', status: 'Endangered', pop: 674, habitat: 'Dry Forest', emoji: '🦁', desc: 'Found only in Gir National Park, Gujarat.' },
    { name: 'Indian Pangolin', sci: 'Manis crassicaudata', type: 'mammal', status: 'Endangered', pop: 5000, habitat: 'Forest & Grassland', emoji: '🦔', desc: 'A scaly anteater.' },
    { name: 'Olive Ridley Turtle', sci: 'Lepidochelys olivacea', type: 'marine', status: 'Vulnerable', pop: 800000, habitat: 'Tropical Ocean', emoji: '🐢', desc: 'Known for mass nesting events called arribadas.' },
    { name: 'Indian Vulture', sci: 'Gyps indicus', type: 'bird', status: 'Critically Endangered', pop: 12000, habitat: 'Open Country', emoji: '🦅', desc: 'Population declined 97% due to diclofenac poisoning.' },
    { name: 'Nilgiri Tahr', sci: 'Nilgiritragus hylocrius', type: 'mammal', status: 'Endangered', pop: 2500, habitat: 'Montane Grassland', emoji: '🐐', desc: 'A wild mountain goat endemic to the Western Ghats.' },
    { name: 'Hoolock Gibbon', sci: 'Hoolock hoolock', type: 'mammal', status: 'Endangered', pop: 5000, habitat: 'Tropical Forest', emoji: '🐒', desc: 'The only ape found in India.' },
    { name: 'Gharial', sci: 'Gavialis gangeticus', type: 'reptile', status: 'Critically Endangered', pop: 650, habitat: 'Freshwater Rivers', emoji: '🐊', desc: 'A fish-eating crocodilian with a distinctive narrow snout.' },
    { name: 'Dugong', sci: 'Dugong dugon', type: 'marine', status: 'Vulnerable', pop: 200, habitat: 'Coastal Waters', emoji: '🐋', desc: 'A marine mammal found in the Gulf of Mannar.' },
    { name: 'Blackbuck', sci: 'Antilope cervicapra', type: 'mammal', status: 'Least Concern', pop: 35000, habitat: 'Grassland & Scrub', emoji: '🦌', desc: 'An antelope native to the Indian subcontinent.' },
    { name: 'Sarus Crane', sci: 'Antigone antigone', type: 'bird', status: 'Vulnerable', pop: 15000, habitat: 'Wetlands', emoji: '🦩', desc: 'The tallest flying bird in the world.' },
    { name: 'Malabar Giant Squirrel', sci: 'Ratufa indica', type: 'mammal', status: 'Least Concern', pop: 8000, habitat: 'Tropical Forest', emoji: '🐿️', desc: 'A large, colorful squirrel endemic to the Western Ghats.' },
    { name: 'Indian Wild Dog', sci: 'Cuon alpinus', type: 'mammal', status: 'Endangered', pop: 2500, habitat: 'Forest', emoji: '🐕', desc: 'Also known as the Dhole.' },
    { name: 'Smooth-coated Otter', sci: 'Lutrogale perspicillata', type: 'mammal', status: 'Vulnerable', pop: 7000, habitat: 'Wetlands & Rivers', emoji: '🦦', desc: 'Found in rivers, lakes, and coastal areas.' },
    { name: 'Indian Cobra', sci: 'Naja naja', type: 'reptile', status: 'Least Concern', pop: 100000, habitat: 'Various', emoji: '🐍', desc: 'One of the "Big Four" snakes in India.' },
    { name: 'Whale Shark', sci: 'Rhincodon typus', type: 'marine', status: 'Endangered', pop: 3000, habitat: 'Open Ocean', emoji: '🦈', desc: 'The largest living fish.' },
  ];

  const regions = [
    { name: 'Jim Corbett National Park', lat: 29.5300, lng: 78.7747, radius: 0.15 },
    { name: 'Ranthambore National Park', lat: 26.0173, lng: 76.5026, radius: 0.12 },
    { name: 'Kaziranga National Park', lat: 26.5775, lng: 93.1711, radius: 0.2 },
    { name: 'Sundarbans Tiger Reserve', lat: 21.9497, lng: 88.8987, radius: 0.3 },
    { name: 'Gir Forest National Park', lat: 21.1243, lng: 70.7934, radius: 0.15 },
    { name: 'Bandipur National Park', lat: 11.6693, lng: 76.6305, radius: 0.1 },
    { name: 'Periyar National Park', lat: 9.4681, lng: 77.2252, radius: 0.1 },
    { name: 'Kanha National Park', lat: 22.3369, lng: 80.6115, radius: 0.15 },
    { name: 'Western Ghats Reserve', lat: 12.0000, lng: 75.5000, radius: 0.5 },
    { name: 'Andaman Islands Marine Reserve', lat: 11.7401, lng: 92.6586, radius: 0.4 },
  ];

  const speciesRegionsMap = {
    'Bengal Tiger': ['Jim Corbett National Park', 'Sundarbans Tiger Reserve', 'Kanha National Park', 'Bandipur National Park', 'Ranthambore National Park', 'Kaziranga National Park'],
    'Indian Elephant': ['Jim Corbett National Park', 'Kaziranga National Park', 'Bandipur National Park', 'Periyar National Park', 'Western Ghats Reserve'],
    'Snow Leopard': ['Jim Corbett National Park'], // Himalaya adjacent
    'Indian Peafowl': ['Jim Corbett National Park', 'Ranthambore National Park', 'Gir Forest National Park', 'Kanha National Park', 'Bandipur National Park', 'Western Ghats Reserve', 'Periyar National Park'],
    'Great Indian Bustard': ['Ranthambore National Park', 'Gir Forest National Park'],
    'Indian Rhinoceros': ['Kaziranga National Park'],
    'Ganges River Dolphin': ['Sundarbans Tiger Reserve', 'Kaziranga National Park', 'Jim Corbett National Park'],
    'King Cobra': ['Western Ghats Reserve', 'Periyar National Park', 'Sundarbans Tiger Reserve', 'Jim Corbett National Park', 'Andaman Islands Marine Reserve'],
    'Indian Star Tortoise': ['Western Ghats Reserve', 'Bandipur National Park', 'Ranthambore National Park', 'Gir Forest National Park'],
    'Red Panda': ['Kaziranga National Park'],
    'Asiatic Lion': ['Gir Forest National Park'], // gir only
    'Indian Pangolin': ['Gir Forest National Park', 'Ranthambore National Park', 'Kanha National Park', 'Bandipur National Park', 'Western Ghats Reserve'],
    'Olive Ridley Turtle': ['Andaman Islands Marine Reserve', 'Sundarbans Tiger Reserve', 'Western Ghats Reserve'],
    'Indian Vulture': ['Ranthambore National Park', 'Jim Corbett National Park', 'Gir Forest National Park', 'Kanha National Park'],
    'Nilgiri Tahr': ['Periyar National Park', 'Western Ghats Reserve'],
    'Hoolock Gibbon': ['Kaziranga National Park'],
    'Gharial': ['Jim Corbett National Park', 'Kaziranga National Park'],
    'Dugong': ['Andaman Islands Marine Reserve'],
    'Blackbuck': ['Ranthambore National Park', 'Gir Forest National Park', 'Kanha National Park'],
    'Sarus Crane': ['Jim Corbett National Park', 'Kanha National Park', 'Kaziranga National Park'],
    'Malabar Giant Squirrel': ['Western Ghats Reserve', 'Periyar National Park', 'Bandipur National Park'],
    'Indian Wild Dog': ['Bandipur National Park', 'Periyar National Park', 'Kanha National Park', 'Western Ghats Reserve', 'Jim Corbett National Park'],
    'Smooth-coated Otter': ['Kaziranga National Park', 'Sundarbans Tiger Reserve', 'Periyar National Park', 'Western Ghats Reserve'],
    'Indian Cobra': ['Jim Corbett National Park', 'Ranthambore National Park', 'Kanha National Park', 'Gir Forest National Park', 'Bandipur National Park', 'Periyar National Park', 'Western Ghats Reserve'],
    'Whale Shark': ['Andaman Islands Marine Reserve', 'Western Ghats Reserve']
  };

  const observers = ['Dr. Sharma', 'Ranger Patel', 'Dr. Gupta', 'Ranger Singh', 'Dr. Reddy', 'Field Team Alpha', 'Volunteer Group B', 'Camera Trap'];
  const sightingNotes = ['Spotted near water source', 'Observed during dawn patrol', 'Camera trap capture', 'Feeding activity noted', 'Juvenile spotted with adult', 'Migration activity detected', 'Resting in shade', 'Group foraging observed', 'Near forest edge', 'Crossing trail'];

  const speciesStmt = db.prepare('INSERT INTO species (name, scientific_name, type, conservation_status, population_estimate, habitat, description, image_emoji) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const sightingStmt = db.prepare('INSERT INTO wildlife_sightings (species_id, latitude, longitude, count, observer, notes, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)');

  db.run('BEGIN TRANSACTION');
  for (let i = 0; i < speciesList.length; i++) {
    const sp = speciesList[i];
    speciesStmt.bind([sp.name, sp.sci, sp.type, sp.status, sp.pop, sp.habitat, sp.desc, sp.emoji]);
    speciesStmt.step();
    speciesStmt.reset();
    const speciesId = i + 1;

    const allowedRegions = speciesRegionsMap[sp.name] || ['Jim Corbett National Park'];
    const numSightings = 15 + Math.floor(Math.random() * 16);
    for (let j = 0; j < numSightings; j++) {
      const regionName = allowedRegions[Math.floor(Math.random() * allowedRegions.length)];
      const region = regions.find(r => r.name === regionName) || regions[0];
      const lat = +(region.lat + (Math.random() - 0.5) * 2 * region.radius).toFixed(4);
      const lng = +(region.lng + (Math.random() - 0.5) * 2 * region.radius).toFixed(4);
      const count = sp.status === 'Critically Endangered' ? 1 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 8);
      const observer = observers[Math.floor(Math.random() * observers.length)];
      const daysAgo = Math.floor(Math.random() * 60);
      const date = new Date(now);
      date.setDate(date.getDate() - daysAgo);
      date.setHours(Math.floor(Math.random() * 24), Math.floor(Math.random() * 60), 0, 0);
      const notes = sightingNotes[Math.floor(Math.random() * sightingNotes.length)];

      sightingStmt.bind([speciesId, lat, lng, count, observer, notes, date.toISOString()]);
      sightingStmt.step();
      sightingStmt.reset();
    }
  }
  db.run('COMMIT');
  speciesStmt.free();
  sightingStmt.free();
  console.log(`  ✅ ${speciesList.length} species with sightings\n`);

  // ──────────────────────────────────────
  // 5. Seed Sample Alerts
  // ──────────────────────────────────────
  console.log('🚨 Seeding alerts...');

  const sampleAlerts = [
    { type: 'pollution', severity: 'critical', title: 'AQI Critical in New Delhi', message: 'Air Quality Index exceeded 300 in New Delhi NCR region.', source: 'AQI Sensor Network' },
    { type: 'pollution', severity: 'warning', title: 'PM2.5 Rising in Kolkata', message: 'PM2.5 levels trending upward, currently at 180 µg/m³.', source: 'Prediction Engine' },
    { type: 'water', severity: 'critical', title: 'Low DO in Yamuna', message: 'Dissolved Oxygen dropped below 3 mg/L at Yamuna Ghat Station.', source: 'Yamuna Ghat Station' },
    { type: 'water', severity: 'warning', title: 'pH Anomaly at Dal Lake', message: 'pH levels at Dal Lake have risen to 9.2, indicating possible algal bloom.', source: 'Dal Lake Monitor' },
    { type: 'water', severity: 'info', title: 'Turbidity Normal at Kaveri', message: 'Post-monsoon turbidity levels at Kaveri Delta have returned to normal.', source: 'Kaveri Delta' },
    { type: 'wildlife', severity: 'critical', title: 'Poaching Alert — Kaziranga', message: 'Unusual activity detected near Kaziranga sector 4.', source: 'Camera Trap Network' },
    { type: 'wildlife', severity: 'warning', title: 'Migration Path Disruption', message: 'Construction detected along elephant corridor in Western Ghats.', source: 'Satellite Monitoring' },
    { type: 'wildlife', severity: 'info', title: 'Tiger Census Update', message: 'Camera traps in Ranthambore identified 3 new tiger cubs.', source: 'Camera Trap Network' },
    { type: 'pollution', severity: 'info', title: 'Air Quality Improved in Bangalore', message: 'AQI in Bangalore dropped below 50. Air quality is now "Good".', source: 'AQI Sensor Network' },
    { type: 'wildlife', severity: 'warning', title: 'Olive Ridley Nesting Disrupted', message: 'Light pollution near Olive Ridley nesting site in Odisha.', source: 'Field Team Alpha' },
  ];

  const alertStmt = db.prepare('INSERT INTO alerts (type, severity, title, message, source, created_at) VALUES (?, ?, ?, ?, ?, ?)');

  db.run('BEGIN TRANSACTION');
  for (let i = 0; i < sampleAlerts.length; i++) {
    const a = sampleAlerts[i];
    const date = new Date(now);
    date.setHours(date.getHours() - i * 3 - Math.floor(Math.random() * 5));
    alertStmt.bind([a.type, a.severity, a.title, a.message, a.source, date.toISOString()]);
    alertStmt.step();
    alertStmt.reset();
  }
  db.run('COMMIT');
  alertStmt.free();
  console.log(`  ✅ ${sampleAlerts.length} alerts\n`);

  // ──────────────────────────────────────
  // 6. Seed Weather Readings
  // ──────────────────────────────────────
  console.log('🌤️ Seeding weather readings...');

  const weatherStmt = db.prepare(
    'INSERT INTO weather_readings (city, temp, feels_like, humidity, pressure, wind_speed, wind_deg, description, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );

  const weatherDescriptions = ['Clear Sky', 'Few Clouds', 'Scattered Clouds', 'Broken Clouds', 'Light Rain', 'Moderate Rain', 'Haze', 'Mist'];

  db.run('BEGIN TRANSACTION');
  for (const city of cities) {
    for (let day = 7; day >= 0; day--) {
      for (let hour = 0; hour < 24; hour += 4) {
        const date = new Date(now);
        date.setDate(date.getDate() - day);
        date.setHours(hour, 0, 0, 0);

        const tempFactor = Math.sin((hour / 24) * Math.PI * 2 - Math.PI / 2); // colder at night, warmer in day
        const temp = +(26 + 6 * tempFactor + (Math.random() * 4 - 2)).toFixed(1);
        const feels_like = +(temp + (Math.random() * 2 - 1)).toFixed(1);
        const humidity = +(60 - 15 * tempFactor + (Math.random() * 10 - 5)).toFixed(1);
        const pressure = +(1008 + (Math.random() * 6 - 3)).toFixed(1);
        const wind_speed = +(3 + Math.random() * 12).toFixed(1);
        const wind_deg = Math.floor(Math.random() * 360);
        const description = weatherDescriptions[Math.floor(Math.random() * weatherDescriptions.length)];

        weatherStmt.bind([city.name, temp, feels_like, humidity, pressure, wind_speed, wind_deg, description, date.toISOString()]);
        weatherStmt.step();
        weatherStmt.reset();
      }
    }
  }
  db.run('COMMIT');
  weatherStmt.free();
  console.log('  ✅ Weather readings seeded for 8 cities × 7 days\n');

  // ──────────────────────────────────────
  // 7. Seed Disasters
  // ──────────────────────────────────────
  console.log('🚨 Seeding disaster management reports...');

  const disasterStmt = db.prepare(
    'INSERT INTO disasters (type, title, description, location_name, latitude, longitude, severity, status, reporter_name, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );

  const sampleDisasters = [
    {
      type: 'cyclone',
      title: 'Cyclone Alert: High Speed Winds Expected',
      description: 'IMD issues warning for cyclone landfall near the coastal region. Inhabitants advised to evacuate to safety shelter zones immediately.',
      location_name: 'Sundarbans Tiger Reserve',
      latitude: 21.9497,
      longitude: 88.8987,
      severity: 'critical',
      status: 'active',
      reporter_name: 'Indian Meteorological Department'
    },
    {
      type: 'flood',
      title: 'Waterlogging & Flood Alert',
      description: 'Heavy precipitation over the last 24 hours has caused rising water levels. Low-lying zones are flooded. Stay indoors.',
      location_name: 'Powai Lake Area, Mumbai',
      latitude: 19.1273,
      longitude: 72.9050,
      severity: 'warning',
      status: 'active',
      reporter_name: 'Mumbai Municipal Corporation'
    },
    {
      type: 'landslide',
      title: 'Landslide Hazard Warning',
      description: 'Soil instability detected along highway corridors due to persistent monsoon downpours. Travel discouraged in mountain passes.',
      location_name: 'Western Ghats Highway',
      latitude: 12.0000,
      longitude: 75.5000,
      severity: 'warning',
      status: 'active',
      reporter_name: 'Geological Survey of India'
    },
    {
      type: 'heatwave',
      title: 'Extreme Heatwave Warning',
      description: 'Temperatures projected to soar past 45°C. Avoid outdoor activity between 11 AM and 4 PM. Drink plenty of water.',
      location_name: 'Ahmedabad District',
      latitude: 23.0225,
      longitude: 72.5714,
      severity: 'critical',
      status: 'active',
      reporter_name: 'Ministry of Health & Family Welfare'
    },
    {
      type: 'fire',
      title: 'Forest Fire Alert',
      description: 'Dry brush and elevated temperatures have triggered a localized bush fire. Forest rangers are on site to contain the blaze.',
      location_name: 'Kaziranga Buffer Zone',
      latitude: 26.5775,
      longitude: 93.1711,
      severity: 'warning',
      status: 'active',
      reporter_name: 'State Forest Guard Command'
    }
  ];

  db.run('BEGIN TRANSACTION');
  for (const d of sampleDisasters) {
    const date = new Date(now);
    date.setHours(date.getHours() - Math.floor(Math.random() * 12));
    disasterStmt.bind([d.type, d.title, d.description, d.location_name, d.latitude, d.longitude, d.severity, d.status, d.reporter_name, date.toISOString()]);
    disasterStmt.step();
    disasterStmt.reset();
  }
  db.run('COMMIT');
  disasterStmt.free();
  console.log('  ✅ 5 active disasters seeded\n');

  // Seed sample feedback for Model Learning
  console.log('🔄 Seeding prediction feedback...');
  db.run('BEGIN TRANSACTION');
  const feedbackStmt = db.prepare(`
    INSERT INTO prediction_feedback (module_name, target_item, predicted_value, actual_status, confidence, recorded_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const feedbackData = [
    // Correct predictions (32 items)
    { module: 'prediction', item: 'Delhi AQI Prediction (24h)', pred: '256 AQI', status: 'correct', conf: 89 },
    { module: 'prediction', item: 'Delhi AQI Prediction (48h)', pred: '291 AQI', status: 'correct', conf: 89 },
    { module: 'prediction', item: 'Mumbai Flood Risk (24h)', pred: '47% Risk', status: 'correct', conf: 76 },
    { module: 'prediction', item: 'Mumbai Flood Risk (48h)', pred: '67% Risk', status: 'correct', conf: 76 },
    { module: 'prediction', item: 'Bangalore Temp (24h)', pred: '31°C', status: 'correct', conf: 85 },
    { module: 'prediction', item: 'Kolkata AQI Prediction (24h)', pred: '185 AQI', status: 'correct', conf: 80 },
    { module: 'prediction', item: 'Chennai Water Quality (24h)', pred: '68 WQI', status: 'correct', conf: 82 },
    { module: 'prediction', item: 'Pune Heatwave Risk (48h)', pred: '12% Risk', status: 'correct', conf: 90 },
    
    { module: 'decision', item: 'Delhi Outdoor Sports Safety', pred: 'HIGH RISK (Restrict)', status: 'correct', conf: 91 },
    { module: 'decision', item: 'Mumbai Flood Preparedness', pred: 'MODERATE RISK (Monitor)', status: 'correct', conf: 84 },
    { module: 'decision', item: 'Ahmedabad Industrial Compliance', pred: 'CRITICAL RISK (Enforce)', status: 'correct', conf: 89 },
    { module: 'decision', item: 'Bangalore Wildlife Stress', pred: 'LOW RISK (Normal)', status: 'correct', conf: 95 },
    { module: 'decision', item: 'Kolkata Drainage Capacity', pred: 'HIGH RISK (Clear Drains)', status: 'correct', conf: 78 },
    { module: 'decision', item: 'Hyderabad Water Turbidity', pred: 'LOW RISK (Normal)', status: 'correct', conf: 88 },
    
    { module: 'recommendation', item: 'Citizen: Wear N95 Mask (Delhi)', pred: 'N95 advised', status: 'correct', conf: 91 },
    { module: 'recommendation', item: 'Schools: Postpone outdoor sports (Delhi)', pred: 'Postpone sports', status: 'correct', conf: 91 },
    { module: 'recommendation', item: 'Govt: Deploy emergency pumps (Mumbai)', pred: 'Deploy pumps', status: 'correct', conf: 84 },
    { module: 'recommendation', item: 'Industry: Reduce emissions (Ahmedabad)', pred: 'Reduce output', status: 'correct', conf: 89 },
    { module: 'recommendation', item: 'Farmer: Delay irrigation (Mumbai)', pred: 'Delay irrigation', status: 'correct', conf: 76 },
    { module: 'recommendation', item: 'Govt: Issue Heat Warning (Ahmedabad)', pred: 'Issue warning', status: 'correct', conf: 92 },

    // More random correct ones to hit 32
    { module: 'prediction', item: 'Hyderabad AQI Prediction (24h)', pred: '95 AQI', status: 'correct', conf: 87 },
    { module: 'prediction', item: 'Pune AQI Prediction (24h)', pred: '78 AQI', status: 'correct', conf: 88 },
    { module: 'prediction', item: 'Ahmedabad AQI Prediction (24h)', pred: '115 AQI', status: 'correct', conf: 85 },
    { module: 'prediction', item: 'Mumbai AQI Prediction (24h)', pred: '125 AQI', status: 'correct', conf: 84 },
    { module: 'prediction', item: 'Kolkata Water Quality (24h)', pred: '70 WQI', status: 'correct', conf: 81 },
    { module: 'prediction', item: 'Delhi Temp (24h)', pred: '42°C', status: 'correct', conf: 93 },
    { module: 'prediction', item: 'Mumbai Temp (24h)', pred: '31°C', status: 'correct', conf: 94 },
    { module: 'prediction', item: 'Chennai Temp (24h)', pred: '34°C', status: 'correct', conf: 92 },
    { module: 'decision', item: 'Chennai Water Scarcity Assessment', pred: 'MODERATE RISK', status: 'correct', conf: 83 },
    { module: 'decision', item: 'Kolkata Heat Stress Assessment', pred: 'MODERATE RISK', status: 'correct', conf: 81 },
    { module: 'recommendation', item: 'Citizen: Stay Hydrated (Ahmedabad)', pred: 'Stay hydrated', status: 'correct', conf: 92 },
    { module: 'recommendation', item: 'Schools: Keep kids indoors (Ahmedabad)', pred: 'Keep indoors', status: 'correct', conf: 92 },

    // Incorrect predictions (3 items)
    { module: 'prediction', item: 'Kolkata Storm Risk (24h)', pred: '75% Risk', status: 'incorrect', conf: 70 },
    { module: 'decision', item: 'Bangalore Water Logging Decision', pred: 'HIGH RISK (Alert)', status: 'incorrect', conf: 68 },
    { module: 'recommendation', item: 'Farmer: Plant early crop (Pune)', pred: 'Plant crop', status: 'incorrect', conf: 65 }
  ];

  const feedbackNow = new Date();
  feedbackData.forEach((fd, idx) => {
    const fDate = new Date(feedbackNow);
    fDate.setHours(feedbackNow.getHours() - (35 - idx) * 4); // Spread over past 6 days
    feedbackStmt.bind([fd.module, fd.item, fd.pred, fd.status, fd.conf, fDate.toISOString()]);
    feedbackStmt.step();
    feedbackStmt.reset();
  });

  db.run('COMMIT');
  feedbackStmt.free();
  console.log('  ✅ 35 feedback records seeded (32 correct, 3 incorrect)\n');

  // ──────────────────────────────────────
  // Save to file
  // ──────────────────────────────────────
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
  db.close();

  console.log('==============================');
  console.log('🎉 Database seeded successfully!');
  console.log(`📁 Database file: ${DB_PATH}`);
}

seed().catch(err => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
