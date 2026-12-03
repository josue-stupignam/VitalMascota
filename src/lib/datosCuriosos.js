const BUCKETS = {
  perro: 'perro',
  gato: 'gato',
  ave: 'ave',
  conejo: 'conejo',
  hamster: 'hamster',
  pez: 'exotico',
  exotico: 'exotico',
};

const DATOS = {
  perro: {
    pequena: [
      'Los perros pequeños queman energía rápido: tres paseos cortos al día les sientan mejor que uno largo.',
      'Su metabolismo es acelerado, así que las porciones pequeñas y frecuentes ayudan a cuidar su digestión.',
      'Cepillar sus dientes dos o tres veces por semana previene el sarro, muy común en razas pequeñas.',
    ],
    mediana: [
      'Un perro mediano necesita entre 30 y 60 minutos de actividad diaria para mantenerse en forma.',
      'Revisar sus cojinetes después de cada paseo evita lesiones por asfalto caliente o piedras.',
      'Las razas medianas suelen ser excelentes compañeras de familia: la socialización temprana es clave.',
    ],
    grande: [
      'Los perros grandes crecen rápido: controlar su peso en la etapa joven protege sus articulaciones.',
      'Evita el ejercicio intenso justo después de comer para prevenir torsión gástrica.',
      'Una cama firme y amplia reduce la presión en caderas y codos.',
    ],
    gigante: [
      'En razas gigantes las articulaciones llevan mucha carga: el peso ideal es su mejor seguro de vida.',
      'Los paseos deben ser moderados y frecuentes, evitando saltos bruscos.',
      'Su esperanza de vida es más corta, así que las revisiones veterinarias cada 6 meses son muy valiosas.',
    ],
  },
  gato: {
    pequena: [
      'Un arenero limpio y amplio previene problemas urinarios, frecuentes en gatos pequeños.',
      'Los gatos necesitan fuentes de agua corriente: beben más y cuidan sus riñones.',
      'Rascadores de altura ayudan a mantener sus uñas sanas y su estrés bajo.',
    ],
    mediana: [
      'Los gatos son depredadores de ráfagas: sesiones de juego de 10 minutos dos veces al día los mantienen activos.',
      'Las alturas son su zona segura: un estante o árbol para gatos mejora su bienestar.',
      'Revisar su peso mensualmente detecta obesidad antes de que sea un problema.',
    ],
    grande: [
      'Las razas grandes necesitan comederos elevados y camas amplias para descansar bien.',
      'Su pelaje largo requiere cepillado diario para evitar nudos y bolas de pelo.',
      'Los juegos de persecución cortos y frecuentes funcionan mejor que el ejercicio prolongado.',
    ],
    gigante: [
      'Los gatos de gran tamaño necesitan superficies resistentes y espacios verticales reforzados.',
      'Su alimentación debe ajustarse al peso real: la ración diaria evita el sobrepeso.',
      'Los controles cardíacos y articulares anuales son recomendables en razas grandes.',
    ],
  },
  ave: {
    pequena: [
      'Las aves pequeñas necesitan horas de luz natural indirecta para regular su ciclo de sueño.',
      'Rotar juguetes cada semana evita el aburrimiento y el picaje de plumas.',
      'Nunca uses aerosoles ni humo cerca de su jaula: su sistema respiratorio es muy sensible.',
    ],
    mediana: [
      'Las aves medianas aprenden rutinas: mantener horarios de comida y descanso reduce su estrés.',
      'Ofrecer vegetales frescos lavados complementa su dieta de semillas o pellets.',
      'El baño con agua tibia una o dos veces por semana mantiene su plumaje saludable.',
    ],
    grande: [
      'Las aves grandes necesitan jaulas amplias y tiempo diario fuera de ellas para ejercitarse.',
      'La interacción social diaria es parte de su salud mental: son aves muy inteligentes.',
      'Revisar su pico y uñas cada mes ayuda a detectar desgastes irregulares.',
    ],
    gigante: [
      'Las aves de gran tamaño requieren refuerzos en perchas y juguetes de madera dura.',
      'Su dieta debe ser variada y supervisada por un veterinario aviar.',
      'El espacio de vuelo reducido exige ejercicio supervisado diario.',
    ],
  },
  conejo: {
    pequena: [
      'El heno fresco debe representar al menos el 80% de la dieta diaria de tu conejo para desgastar sus dientes.',
      'Los conejos nunca deben bañarse con agua salvo indicación veterinaria: se acicalan solos y el estrés es peligroso.',
      'Protege cables eléctricos en casa y ofrece tiempo diario fuera de su recinto en una zona segura.',
    ],
    mediana: [
      'Un conejo necesita verduras de hoja verde lavadas todos los días y agua limpia en bebedero o tazón pesado.',
      'Si tu conejo deja de comer o hacer bolitas por más de 12 horas, acude de inmediato a un veterinario de exóticos.',
      'Cepíllalo semanalmente, sobre todo en época de muda, para evitar obstrucciones por bolas de pelo.',
    ],
    grande: [
      'Los conejos de razas grandes necesitan pisos suaves o tapetes para prevenir úlceras en las patas (pododermatitis).',
      'Las uñas de los conejos crecen continuamente: revísalas cada 4 a 6 semanas.',
      'Mantén su espacio fresco y ventilado: los conejos son muy sensibles a los golpes de calor.',
    ],
    gigante: [
      'Las razas gigantes requieren recintos amplios con espacio suficiente para estirarse y dar saltos.',
      'Controla las porciones de pellets para cuidar sus articulaciones y prioriza heno de calidad ilimitado.',
      'Las revisiones dentales periódicas previenen maloclusiones y dolor al masticar.',
    ],
  },
  hamster: {
    pequena: [
      'Los hámsters son nocturnos: respeta su descanso durante el día y evita despertarlos bruscamente.',
      'Usa una rueda sólida sin barrotes para proteger sus patas y su columna al correr.',
      'Ofrece al menos 15 cm de sustrato seguro de papel o celulosa para que puedan excavar túneles.',
    ],
    mediana: [
      'Los hámsters son solitarios por naturaleza: mantener uno por hábitat evita peleas graves.',
      'Cambia la zona sucia del sustrato con frecuencia en lugar de limpiar todo el hábitat de golpe para no estresarlos.',
      'Incluye baños de arena especial para roedores (sin polvo fino) para mantener su pelaje limpio.',
    ],
    grande: [
      'Complementa su mezcla de semillas con pequeñas porciones de verduras frescas y retira los restos antes de que se fermenten.',
      'Ofréceles bloques de madera segura para roer y mantener sus incisivos en buen tamaño.',
      'Mantén su hábitat lejos de corrientes de aire y luz solar directa.',
    ],
    gigante: [
      'Revisa semanalmente sus mejillas, ojos y peso para detectar cambios de salud a tiempo.',
      'Mantén agua fresca diaria en un bebedero limpio y verifica que la boquilla no se trabe.',
      'Un veterinario especializado en pequeños mamíferos es el ideal para sus revisiones.',
    ],
  },
  exotico: {
    pequena: [
      'Cada especie exótica tiene necesidades precisas de temperatura, humedad y dieta: consúltalas con un veterinario especializado.',
      'Mantén un registro constante de alimentación, mudas y peso para detectar alertas tempranas.',
      'Manipula a tu mascota con manos limpias y movimientos tranquilos para reducir el estrés.',
    ],
    mediana: [
      'Controla el ciclo de luz y oscuridad del hábitat para respetar su ritmo biológico natural.',
      'Usa termómetros e higrómetros confiables si tu especie depende de microclimas estables.',
      'Limpia el recinto con productos seguros libres de aromas fuertes o químicos irritantes.',
    ],
    grande: [
      'Los animales exóticos de mayor tamaño requieren recintos amplios con escondites y enriquecimiento ambiental.',
      'Ajusta la dieta según su etapa de crecimiento y actividad diaria.',
      'Revisa la calidad del agua diariamente y renueva los filtros según corresponda.',
    ],
    gigante: [
      'Un plan de manejo seguro y revisiones periódicas con veterinario de fauna exótica prolongan su bienestar.',
      'Verifica periódicamente la resistencia de cierres, sustratos y fuentes de calor o filtración.',
      'Registra cualquier cambio de apetito o comportamiento en el expediente médico.',
    ],
  },
};

const CONSEJOS = [
  'Primera vez con una mascota: agenda una revisión veterinaria en la primera semana y guarda su carnet de vacunas.',
  'Consejo de bienestar: el agua limpia y fresca debe estar disponible todo el día, todos los días.',
  'Refuerzo de vacunación: revisa cada año el esquema de tu mascota y anota las fechas en el expediente médico.',
  'Bienestar diario: observa su apetito, energía y heces; los cambios pequeños avisan antes que los grandes.',
  'Prevención: desparasita según indique tu veterinario y mantén al día sus vacunas esenciales.',
];

const TITULOS = {
  perro: 'Dato canino del día',
  gato: 'Dato felino del día',
  ave: 'Dato sobre aves',
  conejo: 'Dato sobre conejos',
  hamster: 'Dato sobre hámsters',
  exotico: 'Dato exótico del día',
};

function bucketDeEspecie(especie) {
  return BUCKETS[especie] || 'perro';
}

function indiceDelDia(total, offset = 0) {
  const hoy = new Date();
  const inicio = new Date(hoy.getFullYear(), 0, 0);
  const dia = Math.floor((hoy - inicio) / 86400000);
  return Math.abs(dia + offset) % total;
}

export function getDatoCurioso(especie, talla, offset = 0) {
  const bucket = bucketDeEspecie(especie);
  const porTalla = DATOS[bucket];
  const lista = porTalla[talla] || porTalla.mediana;
  return {
    titulo: TITULOS[bucket],
    texto: lista[indiceDelDia(lista.length, offset)],
    consejo: CONSEJOS[indiceDelDia(CONSEJOS.length, offset)],
    total: lista.length,
  };
}
