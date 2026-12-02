import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';

// A server page nests async components (`await getTranslations()` inside a section). The client renderer of the tests
// cannot render those, so this walks the element tree and replaces each async component by what it returns; sync
// components (client ones with hooks included) stay as they are and render normally afterwards.

type AsyncComponent = (props: unknown) => Promise<ReactNode>;
const isAsync = (type: unknown): type is AsyncComponent => typeof type === 'function' && type.constructor.name === 'AsyncFunction';

export async function resolveAsyncComponents(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolveAsyncComponents));
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<{ children?: ReactNode }>;
  if (isAsync(element.type)) return resolveAsyncComponents(await element.type(element.props));
  if (element.props.children === undefined) return element;
  const children = await Promise.all(Children.toArray(element.props.children).map(resolveAsyncComponents));
  return cloneElement(element, undefined, ...children);
}
