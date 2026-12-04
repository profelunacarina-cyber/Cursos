export function estudiante(cambios = {}) {
  return { id: 4, dni: '12345678', nombre: 'Ana', apellido: 'Pérez', activo: true, ...cambios };
}

export function moduloEvaluable({ activo = true, certificadoModo = 'manual' } = {}) {
  return {
    id: 8,
    certificadoModo,
    autoevaluacion: {
      activa: activo,
      preguntas: Array.from({ length: 15 }, (_, indice) => ({
        id: `p-${indice + 1}`,
        enunciado: `Pregunta ${indice + 1}`,
        opciones: [{ texto: 'A', correcta: true }, { texto: 'B', correcta: false }]
      }))
    }
  };
}

export function respuestas(aciertos = 9, cantidad = 15) {
  return Array.from({ length: cantidad }, (_, indice) => ({
    preguntaId: `p-${indice + 1}`,
    opcion: indice < aciertos ? 0 : 1
  }));
}
