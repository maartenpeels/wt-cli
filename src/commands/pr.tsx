import React from 'react';
import AddCommand from './add.js';

interface Props { branch: string; }

export default function PrCommand({ branch }: Props) {
  return <AddCommand branch={branch} fetchFirst />;
}
