import { getLastNMonthKeys } from '../utils/constants';

function dateInMonth(monthKey, day) {
  const [y, m] = monthKey.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const safeDay = Math.min(Math.max(1, day), maxDay);
  return `${y}-${String(m).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function createSeedData() {
  const nowIso = new Date().toISOString();
  const months = getLastNMonthKeys(6); // oldest -> current month

  // Starter inventory designed for instant testing:
  // - Irani Bakhur starts at exactly 500 ml so ordering Qty 3 of "Irani Bakhur 30ml" shows 500 - 90 = 410 ml!
  // - Oud Malaki (120 ml < 150 ml) & 30ml Spray Bottle (42 pcs < 50 pcs) start low so alerts appear immediately.
  const inventory = [
    {
      id: 'inv_irani_bakhur',
      name: 'Irani Bakhur',
      category: 'Fragrance Oils',
      unit: 'ml',
      stock: 500,
      grade: 'Grade A',
      costPerUnit: 28,
      threshold: 150,
      notes: 'Signature smoky resinous oil',
      isDemo: true,
      updatedAt: nowIso,
    },
    {
      id: 'inv_oud_malaki',
      name: 'Oud Malaki',
      category: 'Fragrance Oils',
      unit: 'ml',
      stock: 120,
      grade: 'Premium',
      costPerUnit: 42,
      threshold: 150,
      notes: 'Deep agarwood blend — restock soon',
      isDemo: true,
      updatedAt: nowIso,
    },
    {
      id: 'inv_ipm',
      name: 'IPM (Isopropyl Myristate)',
      category: 'IPM',
      unit: 'ml',
      stock: 850,
      grade: 'Standard',
      costPerUnit: 1.5,
      threshold: 250,
      notes: 'Fixative / carrier oil',
      isDemo: true,
      updatedAt: nowIso,
    },
    {
      id: 'inv_alcohol',
      name: "Perfumer's Alcohol",
      category: "Perfumer's Alcohol",
      unit: 'ml',
      stock: 1200,
      grade: 'Premium',
      costPerUnit: 1.2,
      threshold: 300,
      notes: 'Cosmetic grade ethanol',
      isDemo: true,
      updatedAt: nowIso,
    },
    {
      id: 'inv_spray_30',
      name: '30ml Spray Bottle',
      category: 'Perfume Bottles',
      unit: 'pcs',
      stock: 42,
      grade: '',
      costPerUnit: 55,
      threshold: 50,
      notes: 'Heavy clear glass with gold atomizer',
      isDemo: true,
      updatedAt: nowIso,
    },
    {
      id: 'inv_attar_6',
      name: '6ml Roll-On Attar Bottle',
      category: 'Attar Bottles',
      unit: 'pcs',
      stock: 115,
      grade: '',
      costPerUnit: 18,
      threshold: 50,
      notes: 'Crystal cut roll-on',
      isDemo: true,
      updatedAt: nowIso,
    },
    {
      id: 'inv_pres_box',
      name: 'Presentation Box',
      category: 'Boxes',
      unit: 'pcs',
      stock: 68,
      grade: '',
      costPerUnit: 38,
      threshold: 50,
      notes: 'Matte black magnetic box with gold foil',
      isDemo: true,
      updatedAt: nowIso,
    },
    {
      id: 'inv_velvet_pkt',
      name: 'Velvet Gift Packet',
      category: 'Packets',
      unit: 'pcs',
      stock: 85,
      grade: '',
      costPerUnit: 12,
      threshold: 30,
      notes: 'Branded carry bag',
      isDemo: true,
      updatedAt: nowIso,
    },
  ];

  // Sellable Product Catalog with exact BOM links
  const products = [
    {
      id: 'prod_irani_30',
      name: 'Irani Bakhur 30ml',
      sellingPrice: 1650,
      costMode: 'auto',
      manualCost: 945,
      bom: [
        { itemId: 'inv_irani_bakhur', quantity: 30 },
        { itemId: 'inv_spray_30', quantity: 1 },
        { itemId: 'inv_pres_box', quantity: 1 },
        { itemId: 'inv_velvet_pkt', quantity: 1 },
      ],
      isDemo: true,
      updatedAt: nowIso,
    },
    {
      id: 'prod_oud_6',
      name: 'Oud Malaki 6ml Attar',
      sellingPrice: 650,
      costMode: 'auto',
      manualCost: 308,
      bom: [
        { itemId: 'inv_oud_malaki', quantity: 6 },
        { itemId: 'inv_attar_6', quantity: 1 },
        { itemId: 'inv_pres_box', quantity: 1 },
      ],
      isDemo: true,
      updatedAt: nowIso,
    },
    {
      id: 'prod_irani_6',
      name: 'Irani Bakhur 6ml Attar',
      sellingPrice: 480,
      costMode: 'auto',
      manualCost: 198,
      bom: [
        { itemId: 'inv_irani_bakhur', quantity: 6 },
        { itemId: 'inv_attar_6', quantity: 1 },
        { itemId: 'inv_velvet_pkt', quantity: 1 },
      ],
      isDemo: true,
      updatedAt: nowIso,
    },
  ];

  // Pre-settled historical orders across the last 6 months (so stock starts clean at 500 ml)
  const makeOrder = (id, monthIdx, day, customerName, phone, product, qty, unitCost, deductions) => {
    const totalRevenue = product.sellingPrice * qty;
    const totalCost = unitCost * qty;
    return {
      id,
      customerName,
      phone,
      productId: product.id,
      productName: product.name,
      quantity: qty,
      orderDate: dateInMonth(months[monthIdx], day),
      unitPrice: product.sellingPrice,
      unitCost,
      totalRevenue,
      totalCost,
      netProfit: totalRevenue - totalCost,
      deductions,
      stockApplied: false, // Historical pre-settled snapshot so Irani Bakhur stays at 500 ml ready to test
      isDemo: true,
      createdAt: `${dateInMonth(months[monthIdx], day)}T10:00:00.000Z`,
    };
  };

  const pIrani30 = products[0];
  const pOud6 = products[1];
  const pIrani6 = products[2];

  const orders = [
    // Month -5
    makeOrder('ord_d1', 0, 6, 'Tanvir Ahmed', '01711-234501', pIrani30, 2, 945, [
      { itemId: 'inv_irani_bakhur', itemName: 'Irani Bakhur', quantity: 60, unit: 'ml' },
    ]),
    makeOrder('ord_d2', 0, 14, 'Nusrat Jahan', '01819-445602', pOud6, 4, 308, [
      { itemId: 'inv_oud_malaki', itemName: 'Oud Malaki', quantity: 24, unit: 'ml' },
    ]),
    makeOrder('ord_d3', 0, 24, 'Rashed Karim', '01912-887103', pIrani6, 3, 198, [
      { itemId: 'inv_irani_bakhur', itemName: 'Irani Bakhur', quantity: 18, unit: 'ml' },
    ]),
    // Month -4
    makeOrder('ord_d4', 1, 5, 'Sabbir Hossain', '01715-663204', pIrani30, 3, 945, []),
    makeOrder('ord_d5', 1, 12, 'Farhana Islam', '01678-332105', pOud6, 3, 308, []),
    makeOrder('ord_d6', 1, 19, 'Mehedi Hasan', '01791-554206', pIrani6, 5, 198, []),
    makeOrder('ord_d7', 1, 27, 'Ariful Islam', '01814-210907', pIrani30, 2, 945, []),
    // Month -3
    makeOrder('ord_d8', 2, 4, 'Mahmudul Hasan', '01711-771208', pIrani30, 4, 945, []),
    makeOrder('ord_d9', 2, 11, 'Sadia Rahman', '01920-663409', pOud6, 5, 308, []),
    makeOrder('ord_d10', 2, 22, 'Kamrul Hasan', '01833-112210', pIrani30, 2, 945, []),
    makeOrder('ord_d11', 2, 28, 'Tasnim Akter', '01744-998811', pIrani6, 4, 198, []),
    // Month -2
    makeOrder('ord_d12', 3, 3, 'Jubayer Alam', '01722-334412', pIrani30, 3, 945, []),
    makeOrder('ord_d13', 3, 10, 'Rifa Tamanna', '01611-445513', pOud6, 6, 308, []),
    makeOrder('ord_d14', 3, 17, 'Imran Siddiqui', '01755-889914', pIrani30, 4, 945, []),
    makeOrder('ord_d15', 3, 25, 'Nabil Chowdhury', '01866-774415', pIrani6, 3, 198, []),
    // Month -1
    makeOrder('ord_d16', 4, 2, 'Ashraful Haque', '01718-902316', pIrani30, 5, 945, []),
    makeOrder('ord_d17', 4, 9, 'Sumaiya Khatun', '01914-567817', pOud6, 4, 308, []),
    makeOrder('ord_d18', 4, 16, 'Faisal Mahmood', '01730-119918', pIrani30, 3, 945, []),
    makeOrder('ord_d19', 4, 21, 'Tarek Aziz', '01845-228819', pIrani6, 6, 198, []),
    makeOrder('ord_d20', 4, 26, 'Lamia Noor', '01680-337720', pOud6, 3, 308, []),
    // Current Month
    makeOrder('ord_d21', 5, 3, 'Rafiqul Islam', '01712-450121', pIrani30, 4, 945, []),
    makeOrder('ord_d22', 5, 8, 'Anika Tabassum', '01822-789022', pOud6, 5, 308, []),
    makeOrder('ord_d23', 5, 12, 'Zahirul Haque', '01760-654323', pIrani30, 3, 945, []),
    makeOrder('ord_d24', 5, 16, 'Marium Sultana', '01933-214524', pIrani6, 4, 198, []),
    makeOrder('ord_d25', 5, 20, 'Shafiq Rahman', '01719-880125', pIrani30, 2, 945, []),
  ];

  return {
    inventory,
    products,
    orders,
    meta: {
      id: 'app_meta',
      initializedAt: nowIso,
      demoSeeded: true,
      notificationsEnabled: false,
      lastBackupAt: null,
    },
  };
}
