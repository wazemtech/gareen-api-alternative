import styles from './console.module.css';

export function PageHeader({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return <header className={styles.header}><div><h1>{title}</h1><p>{description}</p></div>{children && <div className={styles.actions}>{children}</div>}</header>;
}
