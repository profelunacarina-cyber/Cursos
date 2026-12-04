import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import DiarioFinanzas from './DiarioFinanzas.vue';

describe('DiarioFinanzas', () => {
  beforeEach(() => {
    localStorage.clear();
    window.scrollTo = vi.fn();
  });
  afterEach(() => localStorage.clear());

  test('muestra el estante con los tres libritos', () => {
    const wrapper = mount(DiarioFinanzas);
    expect(wrapper.get('h1').text()).toBe('Diario de Finanzas');
    const enlaces = wrapper.findAll('a.libro').map(a => a.attributes('href'));
    expect(enlaces).toEqual(['#finanzas/ahorro', '#finanzas/gastos', '#finanzas/deudas']);
    expect(wrapper.findAll('h2')).toHaveLength(3);
  });

  test('indica por qué placa vas si ya empezaste un librito', async () => {
    localStorage.setItem('finanzas:deudas', '5');
    localStorage.setItem('finanzas:ahorro', '9');
    const wrapper = mount(DiarioFinanzas);
    await wrapper.vm.$nextTick();
    expect(wrapper.get('[data-librito="deudas"]').text()).toContain('Vas por la placa 5 de 8');
    expect(wrapper.get('[data-librito="deudas"]').text()).toContain('Seguir leyendo');
    expect(wrapper.get('[data-librito="ahorro"]').text()).toContain('Ya lo terminaste');
  });

  test('abre el librito elegido en el lector, arriba de todo', async () => {
    const wrapper = mount(DiarioFinanzas, { props: { libro: 'deudas' } });
    await wrapper.vm.$nextTick();
    expect(wrapper.get('iframe').attributes('src')).toBe('/finanzas/deudas.html');
    expect(wrapper.get('h1').text()).toBe('Deudas: ¿cómo salir?');
    expect(wrapper.text()).toContain('Cargando el librito');
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  test('abre directo en una placa si el enlace la indica', async () => {
    const wrapper = mount(DiarioFinanzas, { props: { libro: 'gastos/3' } });
    await wrapper.vm.$nextTick();
    expect(wrapper.get('iframe').attributes('src')).toBe('/finanzas/gastos.html#3');
  });

  test('avisa si el librito pedido no existe', () => {
    const wrapper = mount(DiarioFinanzas, { props: { libro: 'inexistente' } });
    expect(wrapper.find('iframe').exists()).toBe(false);
    expect(wrapper.text()).toContain('No encontramos ese librito');
    expect(wrapper.findAll('a.libro')).toHaveLength(3);
  });

  test('al terminar el librito propone el siguiente y compartir', async () => {
    const wrapper = mount(DiarioFinanzas, { props: { libro: 'deudas' } });
    window.dispatchEvent(new MessageEvent('message', {
      origin: location.origin,
      data: { fuente: 'finanzas', librito: 'deudas', placa: 9, total: 10, fin: true }
    }));
    await wrapper.vm.$nextTick();
    expect(wrapper.get('a[href="#finanzas/ahorro"]').text()).toContain('Seguí con Ahorro');
    expect(wrapper.get('a[href^="https://wa.me/"]').exists()).toBe(true);
    expect(location.hash).toBe('#finanzas/deudas/9');
    wrapper.unmount();
  });
});
