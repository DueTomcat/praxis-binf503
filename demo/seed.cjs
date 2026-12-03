const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, createHash } = require('node:crypto');
const mongoose = require('../backend/node_modules/mongoose');
const bcrypt = require('../backend/node_modules/bcrypt');
const sharp = require('../backend/node_modules/sharp');
const User = require('../backend/models/User');
const Order = require('../backend/models/Order');
const Quote = require('../backend/models/Quote');
const Design = require('../backend/models/Design');
const File = require('../backend/models/File');
const Change = require('../backend/models/ChangeRequest');
const StudioImage = require('../backend/models/StudioImage');
const { demoURI } = require('./database.cjs');

const runtime = path.resolve(__dirname, '../.local-demo');
const media = path.join(__dirname, 'media');
const fixtureVersion = 1;
const sampleId = (key) =>
  new mongoose.Types.ObjectId(
    createHash('sha256')
      .update('kustomize-demo-v1/' + key)
      .digest('hex')
      .slice(0, 24)
  );
const studios = [
  {
    key: 'northline',
    name: 'Northline Studio',
    owner: 'Omar Sami',
    category: 'Furniture',
    location: 'Maadi, Cairo',
    description:
      'Solid wood furniture made for small spaces. We work in oak and walnut, with joinery and finishes chosen for each home.',
    color: '#343c2e',
    mark: '<path d="M32 83V35l56 48V35" fill="none" stroke="ivory" stroke-width="9"/>',
    works: [
      ['bench', 'Sculpted oak entry bench'],
      ['side-table', 'Walnut bedside table'],
    ],
  },
  {
    key: 'loop',
    name: 'Loop Threadworks',
    owner: 'Lina Amin',
    category: 'Clothing',
    location: 'Heliopolis, Cairo',
    description:
      'An embroidery studio for everyday pieces. Bring us a sketch, a phrase or a favorite colour and we’ll stitch it into something wearable.',
    color: '#354778',
    mark: '<path d="M35 68c-12-22 15-44 28-22l13 24c8 15 21 6 16-7M35 68c9 18 25 10 27-8" fill="none" stroke="white" stroke-width="8" stroke-linecap="round"/>',
    works: [
      ['hoodie', 'Indigo botanical hoodie'],
      ['cap', 'Olive sprig cap'],
    ],
  },
  {
    key: 'saha',
    name: 'Saha Clay',
    owner: 'Salma Nour',
    category: 'Ceramics',
    location: 'Fustat, Cairo',
    description:
      'Wheel-thrown tableware and one-off gifts. Our small batches are glazed and finished by hand in Fustat.',
    color: '#a94d38',
    mark: '<path d="M26 51h66c-1 27-13 37-33 37S28 78 26 51z" fill="#f9e4bf"/><path d="M37 42h43" stroke="#f9e4bf" stroke-width="6" stroke-linecap="round"/>',
    works: [
      ['cups', 'Personalized espresso cups'],
      ['vase', 'Two-tone earthenware vase'],
    ],
  },
];
const people = [
  { key: 'maya', name: 'Maya Farid', email: 'maya@kustomize.example.test' },
  { key: 'nour', name: 'Nour Adel', email: 'nour@kustomize.example.test' },
  { key: 'tarek', name: 'Tarek Hany', email: 'tarek@kustomize.example.test' },
];
const orders = [
  [
    'bench',
    'maya',
    'northline',
    'Sculpted oak entry bench',
    'Natural oak, 120 cm wide, for the entrance.',
    'design',
    6800,
    12,
  ],
  [
    'hoodie',
    'maya',
    'loop',
    'Botanical embroidered hoodie',
    'Indigo cotton with a small ivory botanical motif.',
    'making',
    1450,
    8,
  ],
  [
    'cups',
    'maya',
    'saha',
    'Anniversary espresso cups',
    'Two hand-thrown cups with a burgundy stripe for an anniversary.',
    'complete',
    860,
    10,
  ],
  [
    'side-table',
    'nour',
    'northline',
    'Walnut bedside table',
    'One drawer and a cable opening behind the top.',
    'request',
    4300,
    14,
  ],
  [
    'cap',
    'tarek',
    'loop',
    'Olive sprig cap',
    'Ivory canvas and a rust thread sprig, smaller than the first preview.',
    'revise',
    550,
    6,
  ],
  ['vase', 'tarek', 'saha', 'Two-tone vase', 'An earthenware vase with a chalk-white band.', 'quote', 980, 9],
];

function credentials() {
  const file = path.join(runtime, 'studio-accounts.json');
  if (!fs.existsSync(file)) {
    const legacyFile = path.join(runtime, 'accounts.json');
    const old = fs.existsSync(legacyFile) ? JSON.parse(fs.readFileSync(legacyFile, 'utf8')) : {};
    const result = {};
    for (const p of [
      ...people,
      ...studios.map((m) => ({ key: m.key, name: m.owner, email: m.key + '@kustomize.example.test' })),
    ]) {
      const previous = p.key === 'maya' ? old.customer : p.key === 'northline' ? old.business : null;
      result[p.key] = {
        name: p.name,
        email: previous?.email || p.email,
        password: previous?.password || randomBytes(16).toString('base64url'),
      };
    }
    fs.writeFileSync(file, JSON.stringify(result, null, 2), { flag: 'wx', mode: 0o600 });
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
async function prepare({ fresh = false, config }) {
  const uri = demoURI(config);
  const creds = credentials();
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    const db = mongoose.connection.db;
    const hello = await db.admin().command({ hello: 1 });
    if (db.databaseName !== 'kustomize_studio_demo' || hello.setName !== 'kustomizeDemo')
      throw Error('Unexpected demo database or replica set.');
    const markers = db.collection('demostates');
    const marker = await markers.findOne({ _id: 'curated-studios' });
    if (!marker && (await User.exists({})))
      throw Error('This database already has accounts and no demo marker. It was preserved.');
    if (marker && marker.version !== fixtureVersion) throw Error('Unknown demo data version.');
    if (!marker || fresh) {
      await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
      const pictures = {},
        logos = {},
        hashes = {};
      for (const m of studios) {
        logos[m.key] = await sharp(
          Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="' +
              m.color +
              '"/>' +
              m.mark +
              '</svg>'
          )
        )
          .webp()
          .toBuffer();
        for (const [key] of m.works) pictures[key] = fs.readFileSync(path.join(media, key + '.webp'));
      }
      for (const [key, c] of Object.entries(creds)) hashes[key] = await bcrypt.hash(c.password, 10);
      await mongoose.connection.transaction(async (session) => {
        const fixedCustomers = people.map((p) => sampleId('user/' + p.key));
        const fixedMakers = studios.map((m) => sampleId('user/' + m.key));
        const owned = await Order.find({ customer: { $in: fixedCustomers }, business: { $in: fixedMakers } })
          .distinct('_id')
          .session(session);
        for (const model of [Quote, Design, File, Change])
          await model.deleteMany({ order: { $in: owned } }).session(session);
        await Order.deleteMany({ _id: { $in: owned } }).session(session);
        await StudioImage.deleteMany({ owner: { $in: fixedMakers } }).session(session);
        for (const person of people)
          await User.updateOne(
            { _id: sampleId('user/' + person.key) },
            {
              $set: {
                name: person.name,
                email: creds[person.key].email,
                password: hashes[person.key],
                role: 'customer',
              },
            },
            { upsert: true, session }
          );
        for (const m of studios) {
          const owner = sampleId('user/' + m.key);
          const addImage = async (key, data) => {
            const id = sampleId('public/' + m.key + '/' + key);
            await new StudioImage({ _id: id, owner, data }).save({ session });
            return id;
          };
          const logo = await addImage('logo', logos[m.key]),
            gallery = [];
          for (const [key, caption] of m.works)
            gallery.push({ image: await addImage(key, pictures[key]), caption });
          await User.updateOne(
            { _id: owner },
            {
              $set: {
                name: m.owner,
                businessName: m.name,
                email: creds[m.key].email,
                password: hashes[m.key],
                role: 'business',
                studio: {
                  category: m.category,
                  description: m.description,
                  location: m.location,
                  logo,
                  cover: gallery[0].image,
                  gallery,
                },
              },
            },
            { upsert: true, session }
          );
        }
        for (const [key, person, maker, title, description, stage, price, estimatedDays] of orders) {
          const id = sampleId('order/' + key),
            customer = sampleId('user/' + person),
            business = sampleId('user/' + maker);
          const when = new Date(Date.now() - 7 * 86400000),
            later = new Date(Date.now() - 3 * 86400000);
          const ref = new File({
            _id: sampleId('reference/' + key),
            order: id,
            uploadedBy: customer,
            filename: key + '.webp',
            mimeType: 'image/webp',
            data: pictures[key],
          });
          await ref.save({ session });
          const o = new Order({
            _id: id,
            title,
            description,
            customer,
            business,
            quantity: key === 'cups' ? 2 : 1,
            status: 'submitted',
            submittedAt: when,
            referenceFiles: [ref._id],
            specifications: [{ name: 'Finish or detail', value: description }],
          });
          if (stage !== 'request') {
            const accepted = stage !== 'quote';
            const q = new Quote({
              _id: sampleId('quote/' + key),
              order: id,
              revision: 1,
              status: accepted ? 'accepted' : 'sent',
              sentAt: when,
              options: [{ name: 'Made to your brief', price, estimatedDays }],
              selectedOption: accepted ? 0 : null,
              decidedAt: accepted ? later : undefined,
            });
            await q.save({ session });
            o.status = accepted ? 'design_review' : 'quoted';
            if (accepted) o.acceptedQuote = q._id;
          }
          if (!['request', 'quote'].includes(stage)) {
            const approved = ['making', 'complete'].includes(stage);
            const preview = new File({
              _id: sampleId('design-photo/' + key),
              order: id,
              uploadedBy: business,
              filename: key + '-preview.webp',
              mimeType: 'image/webp',
              data: pictures[key],
            });
            await preview.save({ session });
            const design = new Design({
              _id: sampleId('design/' + key),
              order: id,
              image: preview._id,
              version: 1,
              revision: 1,
              status: approved ? 'approved' : stage === 'revise' ? 'changes_requested' : 'pending',
              decidedAt: approved || stage === 'revise' ? later : undefined,
              comments:
                stage === 'revise'
                  ? [{ user: customer, text: 'Please make the sprig a little smaller.', x: 0.5, y: 0.46 }]
                  : [],
            });
            await design.save({ session });
            if (approved) {
              o.approvedDesign = design._id;
              o.startedAt = later;
              o.status = stage === 'complete' ? 'completed' : 'in_progress';
              const steps =
                key === 'hoodie'
                  ? ['Prepare the cotton', 'Embroider the motif', 'Finish and inspect']
                  : ['Throw and trim', 'Glaze and fire', 'Check the pair'];
              o.productionSteps = steps.map((name, i) => ({
                name,
                order: i + 1,
                completed: stage === 'complete' || i === 0,
                completedAt: stage === 'complete' || i === 0 ? later : null,
              }));
              if (stage === 'complete') o.completedAt = new Date();
            }
          }
          await o.save({ session });
        }
        await markers.updateOne(
          { _id: 'curated-studios' },
          { $set: { version: fixtureVersion, preparedAt: new Date() } },
          { upsert: true, session }
        );
      });
    }
    const lines = [
      'Kustomize local demonstration',
      'Open http://127.0.0.1:5173 in two browser profiles.',
      'Customer and studio passwords below are private to this installation.',
      '',
    ];
    for (const key of ['maya', 'northline', 'loop', 'saha']) {
      const c = creds[key];
      lines.push(
        key === 'maya' ? 'Customer – Maya Farid' : studios.find((m) => m.key === key).name,
        c.email,
        c.password,
        ''
      );
    }
    fs.writeFileSync(path.join(runtime, 'DEMO-ACCOUNTS.txt'), lines.join('\r\n'), { mode: 0o600 });
    fs.writeFileSync(
      path.join(runtime, 'CURRENT-REHEARSAL.txt'),
      [
        'Customer: Maya Farid',
        'Northline Studio – bench awaiting design approval',
        'Loop Threadworks – hoodie in production',
        'Saha Clay – completed anniversary cups',
        '',
        'The makers also have requests from other customers to quote or revise.',
        'RESET-DEMO.cmd restores these examples.',
      ].join('\r\n')
    );
    console.log('Studio demo ready: three makers and three distinct orders for Maya.');
  } finally {
    await mongoose.disconnect();
  }
}
module.exports = { prepare };
