import { db, initSchema } from './db.js';

export function seedDatabase({ reset = false } = {}) {
  initSchema();

  if (reset) {
    db.exec(`
      DELETE FROM notifications;
      DELETE FROM bookings;
      DELETE FROM favorites;
      DELETE FROM workers;
      DELETE FROM users;
    `);
  }

  let user = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get('galgundesanika@gmail.com');

  if (!user) {
    const res = db
      .prepare(
        `INSERT INTO users (name, email, role, language, phone, city)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        'Sanika Galgunde',
        'galgundesanika@gmail.com',
        'customer',
        'mr',
        '+91 98220 12345',
        'Pune'
      );
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(res.lastInsertRowid);
  }

  const workerCount = db.prepare('SELECT COUNT(*) as count FROM workers').get().count;
  if (workerCount === 0) {
    const workers = [
      {
        name: 'Ravi Kumar',
        trade: 'Electrician',
        hourly_rate: 350,
        rating: 4.8,
        reviews_count: 124,
        eta_minutes: 15,
        verified: 1,
        available_now: 1,
        image_url:
          'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=400&fit=crop',
        city: 'Pune',
        experience_years: 8,
        completed_jobs: 342,
        about:
          'Certified residential and commercial electrician specializing in wiring, MCB panels, inverter setup, and rapid fault diagnostics.',
        skills: JSON.stringify([
          'Wiring & Rewiring',
          'MCB / Fuse Repair',
          'Inverter & UPS',
          'Ceiling Fans & Lights',
        ]),
      },
      {
        name: 'Suresh Patil',
        trade: 'Plumber',
        hourly_rate: 300,
        rating: 4.7,
        reviews_count: 89,
        eta_minutes: 20,
        verified: 1,
        available_now: 1,
        image_url:
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop',
        city: 'Pune',
        experience_years: 6,
        completed_jobs: 218,
        about:
          'Experienced plumber for leak detection, pipe fitting, bathroom fixtures, tank cleaning, and emergency water line repairs.',
        skills: JSON.stringify([
          'Leak Repair',
          'Tap & Mixer Fitting',
          'Drainage Cleaning',
          'Water Heater Setup',
        ]),
      },
      {
        name: 'Amit Deshmukh',
        trade: 'AC Technician',
        hourly_rate: 450,
        rating: 4.9,
        reviews_count: 156,
        eta_minutes: 25,
        verified: 1,
        available_now: 1,
        image_url:
          'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop',
        city: 'Pune',
        experience_years: 9,
        completed_jobs: 410,
        about:
          'Split and window AC specialist offering foam-jet servicing, gas refilling, compressor diagnostics, and clean installations.',
        skills: JSON.stringify([
          'AC Deep Cleaning',
          'Gas Refilling',
          'Installation',
          'PCB Diagnostics',
        ]),
      },
      {
        name: 'Priya Joshi',
        trade: 'Home Cleaner',
        hourly_rate: 250,
        rating: 4.6,
        reviews_count: 72,
        eta_minutes: 18,
        verified: 1,
        available_now: 1,
        image_url:
          'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop',
        city: 'Pune',
        experience_years: 5,
        completed_jobs: 194,
        about:
          'Eco-friendly deep home, kitchen, and sofa cleaning with trained equipment and guaranteed spotless finishes.',
        skills: JSON.stringify([
          'Full Home Deep Clean',
          'Kitchen Degreasing',
          'Sofa Shampooing',
          'Bathroom Sanitization',
        ]),
      },
      {
        name: 'Vikram Shinde',
        trade: 'Carpenter',
        hourly_rate: 400,
        rating: 4.8,
        reviews_count: 98,
        eta_minutes: 30,
        verified: 1,
        available_now: 0,
        image_url:
          'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&h=400&fit=crop',
        city: 'Pune',
        experience_years: 11,
        completed_jobs: 280,
        about:
          'Custom furniture assembly, door/hinge repair, modular kitchen adjustments, and lock replacement.',
        skills: JSON.stringify([
          'Furniture Assembly',
          'Door & Lock Repair',
          'Modular Kitchen',
          'Wood Polishing',
        ]),
      },
      {
        name: 'Neha Kulkarni',
        trade: 'Appliance Repair',
        hourly_rate: 380,
        rating: 4.7,
        reviews_count: 64,
        eta_minutes: 22,
        verified: 1,
        available_now: 1,
        image_url:
          'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&h=400&fit=crop',
        city: 'Pune',
        experience_years: 7,
        completed_jobs: 165,
        about:
          'Washing machine, refrigerator, microwave, and water purifier repair with genuine spare parts.',
        skills: JSON.stringify([
          'Washing Machine',
          'Refrigerator Repair',
          'Microwave Service',
          'RO Purifier',
        ]),
      },
    ];

    const insertWorker = db.prepare(`
      INSERT INTO workers (
        name, trade, hourly_rate, rating, reviews_count, eta_minutes,
        verified, available_now, image_url, city, experience_years,
        completed_jobs, about, skills
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const w of workers) {
      insertWorker.run(
        w.name,
        w.trade,
        w.hourly_rate,
        w.rating,
        w.reviews_count,
        w.eta_minutes,
        w.verified,
        w.available_now,
        w.image_url,
        w.city,
        w.experience_years,
        w.completed_jobs,
        w.about,
        w.skills
      );
    }
  }

  const additionalWorkers = [
    ['Anita Sharma', 'Tailor', 250, 4.9, 167, 30, 'Pune', 'Women-led tailoring and custom alterations.', 'Blouse, Uniforms, Alterations'],
    ['Priya Mehta', 'Cook', 200, 4.9, 89, 10, 'Pune', 'Fresh vegetarian meals and daily tiffin delivery.', 'Tiffin, Vegetarian, Meal Prep'],
    ['Rohit Mishra', 'Tutor', 500, 4.8, 78, 25, 'Pune', 'Patient academic tutoring for school students.', 'Maths, Science, Exam Prep'],
  ];
  const insertAdditional = db.prepare(`
    INSERT INTO workers (
      name, trade, hourly_rate, rating, reviews_count, eta_minutes,
      verified, available_now, image_url, city, experience_years,
      completed_jobs, about, skills
    ) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?, 6, 180, ?, ?)
  `);
  for (const [name, trade, rate, rating, reviews, eta, city, about, skills] of additionalWorkers) {
    const exists = db.prepare('SELECT id FROM workers WHERE name = ?').get(name);
    if (!exists) {
      insertAdditional.run(
        name,
        trade,
        rate,
        rating,
        reviews,
        eta,
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop',
        city,
        about,
        JSON.stringify(skills.split(', '))
      );
    }
  }

  const favCount = db
    .prepare('SELECT COUNT(*) as count FROM favorites WHERE user_id = ?')
    .get(user.id).count;

  if (favCount === 0) {
    const ravi = db.prepare('SELECT id FROM workers WHERE name = ?').get('Ravi Kumar');
    const suresh = db.prepare('SELECT id FROM workers WHERE name = ?').get('Suresh Patil');
    const insertFav = db.prepare(
      'INSERT OR IGNORE INTO favorites (user_id, worker_id) VALUES (?, ?)'
    );
    if (ravi) insertFav.run(user.id, ravi.id);
    if (suresh) insertFav.run(user.id, suresh.id);
  }

  const notifCount = db
    .prepare('SELECT COUNT(*) as count FROM notifications WHERE user_id = ?')
    .get(user.id).count;

  if (notifCount === 0) {
    const insertNotif = db.prepare(
      'INSERT INTO notifications (user_id, title, body, read) VALUES (?, ?, ?, ?)'
    );
    insertNotif.run(
      user.id,
      'Ravi Kumar is available now',
      'Your favorite Electrician can reach you in 15 mins.',
      0
    );
    insertNotif.run(
      user.id,
      'Welcome to LocalLink AI',
      'Save trusted workers and switch language anytime in Profile Settings.',
      0
    );
  }

  const bookingCount = db
    .prepare('SELECT COUNT(*) as count FROM bookings WHERE user_id = ?')
    .get(user.id).count;

  if (bookingCount === 0) {
    const ravi = db.prepare('SELECT id, hourly_rate FROM workers WHERE name = ?').get('Ravi Kumar');
    if (ravi) {
      db.prepare(
        `INSERT INTO bookings (user_id, worker_id, service_date, service_time, address, notes, estimated_total, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        user.id,
        ravi.id,
        '2026-12-26',
        '10:30 AM',
        'Kothrud, Pune',
        'Check living room MCB trip and fan regulator',
        ravi.hourly_rate,
        'Confirmed'
      );
    }
  }

  const chatCount = db.prepare('SELECT COUNT(*) as count FROM chat_messages').get().count;
  if (chatCount === 0) {
    const insertChat = db.prepare(
      'INSERT INTO chat_messages (conversation_id, sender_type, text) VALUES (?, ?, ?)'
    );
    insertChat.run(
      'sanika',
      'me',
      'HI sanika, are you ready to work in my home as a maid'
    );
    insertChat.run('sanika', 'them', 'hi');
    insertChat.run('sanika', 'them', 'yes i am ready');
  }
}

const isMain = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isMain) {
  seedDatabase({ reset: process.argv.includes('--reset') });
  console.log('Database seeded successfully.');
}
